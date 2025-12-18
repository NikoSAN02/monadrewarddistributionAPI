const { ethers } = require('ethers');
const logger = require('./logger');

class EvmService {
  constructor() {
    this.network = process.env.EVM_NETWORK || 'monad-testnet';
    this.rpcUrl = process.env.EVM_RPC_URL || 'https://testnet-rpc.monad.xyz/';

    // Initialize provider
    this.provider = new ethers.JsonRpcProvider(this.rpcUrl);

    // Initialize wallet
    if (!process.env.SERVER_WALLET_PRIVATE_KEY) {
      if (process.env.NODE_ENV !== 'production') {
        this.wallet = ethers.Wallet.createRandom(this.provider);
        console.warn('⚠️ WARNING: Using a generated wallet for development. DO NOT use in production!');
        console.log(`📝 Development server wallet address: ${this.wallet.address}`);
        console.log('📝 To use a real wallet, set SERVER_WALLET_PRIVATE_KEY in your .env file');
      } else {
        throw new Error('SERVER_WALLET_PRIVATE_KEY is required in environment variables');
      }
    } else {
      try {
        this.wallet = new ethers.Wallet(process.env.SERVER_WALLET_PRIVATE_KEY, this.provider);
        console.log(`✅ Server wallet initialized: ${this.wallet.address}`);
      } catch (error) {
        throw new Error(`Invalid server wallet private key: ${error.message}`);
      }
    }

    // Token contract info
    this.tokenAddress = process.env.TOKEN_CONTRACT_ADDRESS;
    // Basic ERC20 ABI for transfer and balance
    this.erc20Abi = [
      "function transfer(address to, uint256 amount) returns (bool)",
      "function balanceOf(address owner) view returns (uint256)",
      "function decimals() view returns (uint8)",
      "function symbol() view returns (string)"
    ];
  }

  /**
   * Get the server wallet instance
   * @returns {ethers.Wallet} Server wallet
   */
  getServerWallet() {
    return this.wallet;
  }

  /**
   * Get provider instance
   * @returns {ethers.JsonRpcProvider} Provider
   */
  getProvider() {
    return this.provider;
  }

  /**
   * Check if an address is a valid EVM address
   * @param {string} address - Address to validate
   * @returns {boolean} True if valid
   */
  isValidAddress(address) {
    return ethers.isAddress(address);
  }

  /**
   * Get native coin balance (MON)
   * @returns {Promise<string>} Balance in MON
   */
  async getNativeBalance() {
    try {
      const balance = await this.provider.getBalance(this.wallet.address);
      return ethers.formatEther(balance);
    } catch (error) {
      console.error('Error getting native balance:', error);
      throw new Error(`Failed to get native balance: ${error.message}`);
    }
  }

  /**
   * Get ERC20 token balance
   * @param {string} [tokenAddress] - Optional token address, defaults to env var
   * @returns {Promise<string>} Token balance formatted
   */
  async getTokenBalance(tokenAddress = this.tokenAddress) {
    if (!tokenAddress) {
      console.warn('No token address provided for balance check');
      return "0";
    }

    try {
      const contract = new ethers.Contract(tokenAddress, this.erc20Abi, this.provider);
      const balance = await contract.balanceOf(this.wallet.address);
      const decimals = await contract.decimals();
      return ethers.formatUnits(balance, decimals);
    } catch (error) {
      console.error('Error getting token balance:', error);
      // Don't throw if just checking balance, maybe return 0
      return "0";
    }
  }

  /**
   * Transfer ERC20 tokens
   * @param {string} recipientAddress - Recipient address
   * @param {string|number} amount - Amount to transfer
   * @returns {Promise<string>} Transaction hash
   */
  async transferToken(recipientAddress, amount) {
    if (!this.tokenAddress) {
      throw new Error('TOKEN_CONTRACT_ADDRESS not set in environment');
    }

    if (!this.isValidAddress(recipientAddress)) {
      throw new Error('Invalid recipient address');
    }

    try {
      const contract = new ethers.Contract(this.tokenAddress, this.erc20Abi, this.wallet);

      // Get decimals to format amount correctly
      const decimals = await contract.decimals();
      const amountWei = ethers.parseUnits(amount.toString(), decimals);

      // Check balance first
      const balance = await contract.balanceOf(this.wallet.address);
      if (balance < amountWei) {
        throw new Error(`Insufficient token balance. Available: ${ethers.formatUnits(balance, decimals)}, Required: ${amount}`);
      }

      // Send transaction
      const tx = await contract.transfer(recipientAddress, amountWei);
      console.log(`Transaction sent: ${tx.hash}`);

      // Wait for confirmation
      const receipt = await tx.wait();
      console.log(`Transaction confirmed in block ${receipt.blockNumber}`);

      return tx.hash;
    } catch (error) {
      console.error('Error in transferToken:', error);
      throw new Error(`Failed to transfer tokens: ${error.message}`);
    }
  }
}

module.exports = EvmService;
