// cli/src/utils/logger.mjs
import chalk from 'chalk';

export const logger = {
  info(message) {
    console.log(chalk.gray(`[信息] ${message}`));
  },
  success(message) {
    console.log(chalk.green(`[成功] ${message}`));
  },
  warning(message) {
    console.log(chalk.yellow(`[警告] ${message}`));
  },
  error(message) {
    console.error(chalk.red(`[错误] ${message}`));
  },
  debug(message) {
    if (process.env.DEBUG) {
      console.log(chalk.gray(`[调试] ${message}`));
    }
  }
};
