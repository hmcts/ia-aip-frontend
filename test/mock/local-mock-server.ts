import Logger, { getLogLabel } from '../../app/utils/logger';
import { bootstrap } from '../functional/bootstrap';

const logger: Logger = new Logger();
const logLabel: string = getLogLabel(__filename);

bootstrap()
  .then(() => logger.trace('started', logLabel))
  .catch(() => logger.trace('failed', logLabel));