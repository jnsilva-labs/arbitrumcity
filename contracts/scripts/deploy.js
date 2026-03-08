const hre = require("hardhat");

async function main() {
  const ArbitrumCityNFT = await hre.ethers.getContractFactory("ArbitrumCityNFT");
  const nft = await ArbitrumCityNFT.deploy();
  await nft.waitForDeployment();
  const address = await nft.getAddress();
  console.log(`ArbitrumCityNFT deployed to: ${address}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
