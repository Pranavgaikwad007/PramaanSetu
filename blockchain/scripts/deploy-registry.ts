import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  const Factory = await ethers.getContractFactory("PramaanSetuRegistry");
  const registry = await Factory.deploy(deployer.address);
  await registry.waitForDeployment();
  console.log("PramaanSetuRegistry deployed to:", await registry.getAddress());
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
