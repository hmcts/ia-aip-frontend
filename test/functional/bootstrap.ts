// Add this at the top of test/functional/bootstrap.ts
import https from 'https';
import * as process from 'process';
import express from 'express';
import fs from 'graceful-fs';
import { getLocal, Mockttp } from 'mockttp';
import { createApp } from '../../app/app';
import Logger, { getLogLabel } from '../../app/utils/logger';
import * as testStateHelper from '../e2e-test/testStateHelper';
import ccdHandlers from '../mock/ccd/handlers';
import dmHandlers from '../mock/document-management-store/handlers';
import idamHandlers from '../mock/idam/handlers';
import { setupPcqHealth } from '../mock/pcq/handlers/health';
import { setupPostcodeLookup } from '../mock/postcode-lookup/handlers/postcodeLookup';
import { setupSignLanguage } from '../mock/refdata/handlers/sign-language';
import { setupInterpreterLanguage } from '../mock/refdata/handlers/spoken-language';
import { setupLease } from '../mock/s2s/handlers/lease';

// Your main app
const port: number | string = process.env.PORT || 3000;
const logger: Logger = new Logger();
const logLabel: string = getLogLabel(__filename);

let mainServer: https.Server;
const mockServers: { server: any; port: number }[] = [];
let isBootstrapped = false;

async function startMockServer(port: number, setupFns: ((ms: any) => Promise<void>)[]) {
  const mockServer: Mockttp = getLocal({ debug: false });
  await mockServer.start(port);
  const setupFnsArray: Promise<void>[] = setupFns.map(fn => fn(mockServer));
  await Promise.all(setupFnsArray);

  mockServers.push({ server: mockServer, port });
  logger.trace(`Mockttp server listening on port ${port}`, logLabel);
  return mockServer;
}

export async function bootstrap() {
  if (isBootstrapped) {
    logger.trace('Bootstrap already executed, skipping duplicate call', logLabel);
    return;
  }
  isBootstrapped = true;

  testStateHelper.resetTestState();

  // Start service mock servers
  await startMockServer(20000, ccdHandlers);
  await startMockServer(20001, idamHandlers);
  await startMockServer(20002, [ setupPostcodeLookup ]);
  await startMockServer(20003, dmHandlers);
  await startMockServer(20004, [ setupLease ]);
  await startMockServer(20005, [ setupPcqHealth ]);
  await startMockServer(20006, [ setupInterpreterLanguage, setupSignLanguage ]);
  logger.trace('servers set up', logLabel);

  // Start main app
  const app: express.Application = createApp();
  mainServer = https.createServer({
    key: fs.readFileSync('keys/server.key'),
    cert: fs.readFileSync('keys/server.cert')
  }, app).listen(port, () => {
    logger.trace('Main server listening', logLabel);
  });
}

export async function teardownAll() {
  try {
    if (mainServer) {
      await new Promise<void>(resolve =>
        mainServer.close(() => resolve()));
    }

    for (const { server, port } of mockServers) {
      await server.stop();  // mockttp supports stop()
      logger.trace(`Stopped mock server on port ${port}`, logLabel);
    }
  } catch (e) {
    logger.exception(e, logLabel);
  } finally {
    failureCheck();
  }
}

export function failureCheck() {
  const testState = testStateHelper.readTestState();
  // eslint-disable-next-line no-console
  console.log('---------------------');
  const uniqueTitles = new Set(testState.testsRun);
  // eslint-disable-next-line no-console
  console.log('Total scenarios run: ' + uniqueTitles.size);
  const uniqueTitlesPassed = new Set(testState.testsPassed);
  // eslint-disable-next-line no-console
  console.log('Scenarios passed: ' + uniqueTitlesPassed.size);
  // eslint-disable-next-line no-console
  console.log('---------------------');
  if (uniqueTitles.size > 0 && uniqueTitlesPassed.size === uniqueTitles.size) {
    process.exit(0);
  } else {
    for (const title of uniqueTitlesPassed) {
      uniqueTitles.delete(title);
    }
    // eslint-disable-next-line no-console
    console.log('Scenarios failed: ', uniqueTitles);
    process.exit(1);
  }
}
