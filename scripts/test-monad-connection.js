require('dotenv').config();
const EvmService = require('../utils/evm');

async function testConnection() {
    console.log('Testing connection to Monad Testnet...');

    try {
        const evmService = new EvmService();
        const serverWallet = evmService.getServerWallet();

        console.log(`Connected to RPC: ${evmService.rpcUrl}`);
        console.log(`Server Wallet Address: ${serverWallet.address}`);

        const nativeBalance = await evmService.getNativeBalance();
        console.log(`Native Balance (MON): ${nativeBalance}`);

        if (process.env.TOKEN_CONTRACT_ADDRESS) {
            console.log(`Checking Token Balance for: ${process.env.TOKEN_CONTRACT_ADDRESS}`);
            const tokenBalance = await evmService.getTokenBalance();
            console.log(`Token Balance: ${tokenBalance}`);
        } else {
            console.log('No TOKEN_CONTRACT_ADDRESS set, skipping token balance check.');
        }

        console.log('✅ Connection test passed!');
    } catch (error) {
        console.error('❌ Connection test failed:', error.message);
        process.exit(1);
    }
}

testConnection();
