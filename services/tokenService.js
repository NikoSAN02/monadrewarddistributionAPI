const EvmService = require('../utils/evm');
const logger = require('../utils/logger');

class TokenService {
  constructor() {
    this.evmService = new EvmService();
  }

  /**
   * Transfer tokens to a recipient
   * @param {string} recipientAddress - Recipient's wallet address
   * @param {number} amount - Amount of tokens to transfer
   * @returns {Promise<string>} Transaction hash
   */
  async transferTokens(recipientAddress, amount) {
    try {
      logger.info('Starting token transfer', { recipient: recipientAddress, amount });

      // Validate inputs
      if (!recipientAddress || !this.evmService.isValidAddress(recipientAddress)) {
        const error = new Error('Invalid recipient address');
        logger.error('Invalid recipient address', { recipient: recipientAddress });
        throw error;
      }

      if (typeof amount !== 'number' || amount <= 0) {
        const error = new Error('Amount must be a positive number');
        logger.error('Invalid amount provided', { amount, recipient: recipientAddress });
        throw error;
      }

      // Check native balance for gas fees (optional but good practice)
      // We can also check token balance here if we want to fail fast before hitting the chain
      // But let's rely on the service method for now

      // Perform Transfer
      const hash = await this.evmService.transferToken(recipientAddress, amount);

      logger.logTransaction(hash, recipientAddress, amount);

      return hash;
    } catch (error) {
      logger.logTransactionError(recipientAddress, amount, error);
      throw error;
    }
  }

  /**
   * Transfer multiple tokens to multiple recipients
   * @param {Array<{address: string, amount: number}>} recipients - Array of recipient addresses and amounts
   * @returns {Promise<Array<{address: string, amount: number, success: boolean, transaction?: string, error?: string}>>} Results for each transfer
   */
  async transferTokensBatch(recipients) {
    const results = [];

    // For now, sequential execution. 
    // Optimization: Could use Promise.all for concurrency if the nonce management is handled by ethers/provider correctly 
    // or if we use a multicall contract. 
    // Sequential is safer for nonce management with a single wallet.
    for (const recipient of recipients) {
      try {
        const transaction = await this.transferTokens(recipient.address, recipient.amount);
        results.push({
          address: recipient.address,
          amount: recipient.amount,
          success: true,
          transaction: transaction
        });
      } catch (error) {
        results.push({
          address: recipient.address,
          amount: recipient.amount,
          success: false,
          error: error.message
        });
      }
    }

    return results;
  }
}

module.exports = TokenService;