import { expect } from "chai";
import { ethers } from "hardhat";

describe("PramaanSetuFoundation (Phase 0 Smoke Test)", function () {
  it("deploys and sets expected protocol metadata and owner", async function () {
    const [deployer] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("PramaanSetuFoundation");
    const contract = await Factory.deploy(deployer.address);
    await contract.waitForDeployment();

    expect(await contract.PROTOCOL_NAME()).to.equal("PramaanSetu");
    expect(await contract.PROTOCOL_VERSION()).to.equal("0.1.0-phase0");
    expect(await contract.owner()).to.equal(deployer.address);
  });
});
