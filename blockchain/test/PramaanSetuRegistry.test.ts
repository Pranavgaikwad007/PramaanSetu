import { expect } from "chai";
import type { BaseContract, ContractRunner } from "ethers";
import { ethers } from "hardhat";

interface VerifyResult {
  exists: boolean;
  commitmentMatches: boolean;
  issuerTrusted: boolean;
  revoked: boolean;
  versionNumber: bigint;
  issuer: string;
  issuedAt: bigint;
}

interface RegistryContract extends BaseContract {
  connect(runner?: ContractRunner | null): RegistryContract;
  authorizeIssuer(issuer: string): Promise<unknown>;
  revokeIssuer(issuer: string): Promise<unknown>;
  registerReportCommitment(reportKey: string, commitmentHash: string): Promise<unknown>;
  supersedeReportCommitment(reportKey: string, newCommitmentHash: string): Promise<unknown>;
  revokeReport(reportKey: string, reasonHash: string): Promise<unknown>;
  verifyCommitment(reportKey: string, candidateCommitment: string): Promise<VerifyResult>;
}

describe("PramaanSetuRegistry (Privacy-Preserving Verification)", function () {
  it("authorizes issuers, anchors zero-PII commitments, supersedes, and revokes", async function () {
    const [admin, hospital, rogue, otherHospital] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("PramaanSetuRegistry");
    const registry = (await Factory.deploy(admin.address)) as unknown as RegistryContract;
    await registry.waitForDeployment();

    const reportKey = ethers.keccak256(ethers.toUtf8Bytes("PS-2026-DEMO-1234"));
    const commitmentV1 = ethers.keccak256(ethers.toUtf8Bytes("sha256:v1:salt1"));
    const commitmentV2 = ethers.keccak256(ethers.toUtf8Bytes("sha256:v2:salt2"));
    const tampered = ethers.keccak256(ethers.toUtf8Bytes("sha256:tampered:salt"));

    // Unauthorized caller cannot anchor
    await expect(
      registry.connect(rogue).registerReportCommitment(reportKey, commitmentV1),
    ).to.be.revertedWithCustomError(registry, "UnauthorizedIssuer");

    // Admin authorizes hospital
    await expect(registry.connect(admin).authorizeIssuer(hospital.address))
      .to.emit(registry, "IssuerAuthorized")
      .withArgs(hospital.address, admin.address);

    // Hospital anchors privacy-preserving commitment
    await expect(
      registry.connect(hospital).registerReportCommitment(reportKey, commitmentV1),
    )
      .to.emit(registry, "ReportAnchored")
      .withArgs(reportKey, commitmentV1, hospital.address, 1);

    // Verify original vs tampered commitment
    const okResult = await registry.verifyCommitment(reportKey, commitmentV1);
    expect(okResult.exists).to.equal(true);
    expect(okResult.commitmentMatches).to.equal(true);
    expect(okResult.issuerTrusted).to.equal(true);
    expect(okResult.revoked).to.equal(false);
    expect(okResult.versionNumber).to.equal(1n);

    const badResult = await registry.verifyCommitment(reportKey, tampered);
    expect(badResult.exists).to.equal(true);
    expect(badResult.commitmentMatches).to.equal(false);

    // Only issuing hospital can supersede
    await registry.connect(admin).authorizeIssuer(otherHospital.address);
    await expect(
      registry.connect(otherHospital).supersedeReportCommitment(reportKey, commitmentV2),
    ).to.be.revertedWithCustomError(registry, "NotIssuingInstitution");

    await expect(
      registry.connect(hospital).supersedeReportCommitment(reportKey, commitmentV2),
    )
      .to.emit(registry, "ReportSuperseded")
      .withArgs(reportKey, commitmentV2, hospital.address, 2);

    const v2Result = await registry.verifyCommitment(reportKey, commitmentV2);
    expect(v2Result.commitmentMatches).to.equal(true);
    expect(v2Result.versionNumber).to.equal(2n);

    // Revoke report
    const reasonHash = ethers.keccak256(ethers.toUtf8Bytes("QA sample mislabeling"));
    await expect(registry.connect(hospital).revokeReport(reportKey, reasonHash))
      .to.emit(registry, "ReportRevoked")
      .withArgs(reportKey, hospital.address, reasonHash);

    const revokedResult = await registry.verifyCommitment(reportKey, commitmentV2);
    expect(revokedResult.revoked).to.equal(true);

    // Admin can revoke compromised issuer trust
    await registry.connect(admin).revokeIssuer(hospital.address);
    const untrustedResult = await registry.verifyCommitment(reportKey, commitmentV2);
    expect(untrustedResult.issuerTrusted).to.equal(false);
  });
});
