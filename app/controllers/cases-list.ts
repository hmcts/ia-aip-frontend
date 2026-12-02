import config from 'config';
import { NextFunction, Request, Response, Router } from 'express';
import i18n from '../../locale/en.json';
import { States } from '../data/states';
import { citizenLimiter } from '../middleware/distributedRateLimiter';
import { paths } from '../paths';
import UpdateAppealService from '../service/update-appeal-service';
import Logger, { getLogLabel } from '../utils/logger';
import { createStructuredError } from '../utils/validations/fields-validations';

const maxDraftAppeals: number = config.get('maxDraftAppeals');
const logger: Logger = new Logger();
const logLabel: string = getLogLabel(__filename);
const useRedis: boolean = config.get('session.useRedis') === true;

export enum ErrorCode {
  tooManyDrafts = 'tooManyDrafts',
  deleteDraftError = 'deleteDraftError',
  deleteNonDraftError = 'deleteNonDraftError',
  caseNotFound = 'caseNotFound'
}

function refreshCasesList() {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      req.session.refreshCasesList = true;
      return res.redirect(paths.common.casesList);
    } catch (e) {
      next(e);
    }
  };
}

function getCasesList(updateAppealService: UpdateAppealService) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (req.session.refreshCasesList) {
        await updateAppealService.loadAppealsList(req);
        req.session.refreshCasesList = false;
      }
      let errorList: ValidationError[] = null;
      const caseId: string = req?.query?.caseId as string;
      const deleteDraftAppealId = `${i18n.pages.casesList.deleteLinkId}-${caseId}`;
      switch (req?.query?.errorCode as ErrorCode) {
        case ErrorCode.tooManyDrafts:
          errorList = [(createStructuredError(i18n.pages.casesList.createNewAppealId,
            i18n.pages.casesList.tooManyDraftsError))];
          break;
        case ErrorCode.deleteDraftError:
          errorList = [(createStructuredError(deleteDraftAppealId,
            i18n.pages.casesList.deleteDraftError.replace('{{ caseId }}', caseId)))];
          break;
        case ErrorCode.caseNotFound:
          errorList = [(createStructuredError('',
            i18n.pages.casesList.caseNotFoundError.replace('{{ caseId }}', caseId)))];
          break;
        case ErrorCode.deleteNonDraftError:
          errorList = [(createStructuredError(deleteDraftAppealId,
            i18n.pages.casesList.deleteNonDraftError.replace('{{ caseId }}', caseId)))];
          break;
        default:
          break;
      }

      const cases: CaseListItem[] = req.session.casesList || [];
      const appellantCases: CaseListItem[] = cases.filter(caseItem => !caseItem.isNonLegalRep);
      const nlrCases: CaseListItem[] = cases.filter(caseItem => caseItem.isNonLegalRep);
      return res.render('cases-list.njk', {
        createNewAppealUrl: paths.common.createNewAppeal,
        appellantCases,
        nlrCases,
        errorList: errorList
      });

    } catch (e) {
      next(e);
    }
  };
}

function getCreateNewAppeal(updateAppealService: UpdateAppealService) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const casesList: CaseListItem[] = req.session.casesList || [];
    const draftAppeals: CaseListItem[] = casesList
      .filter(appeal => appeal.state === States.APPEAL_STARTED.id);
    if (draftAppeals.length >= maxDraftAppeals) {
      return res.redirect(`${paths.common.casesList}?errorCode=${ErrorCode.tooManyDrafts}`);
    }
    try {
      req.session.isNonLegalRep = false;
      await updateAppealService.createNewAppeal(req);
      return res.redirect(paths.common.overview);
    } catch (e) {
      next(e);
    }
  };
}

function getDeleteDraftAppeal(updateAppealService: UpdateAppealService) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const appealToDelete: CaseListItem =
      req.session?.casesList.find(appeal => appeal.id == req?.params?.id);
    if (appealToDelete) {
      if (appealToDelete.state !== States.APPEAL_STARTED.id) {
        return res.redirect(`${paths.common.casesList}?errorCode=${ErrorCode.deleteNonDraftError}&caseId=${appealToDelete.id}`);
      }
      try {
        await updateAppealService.deleteDraftAppeal(req);
        return res.redirect(paths.common.casesList);
      } catch (e) {
        logger.exception(e, logLabel);
      }
    } else {
      logger.exception(`Could not find appeal to delete with id ${req?.params?.id} in user casesList: ${JSON.stringify(req.session.casesList)}`, logLabel);
    }
    let caseId: string = appealToDelete?.id;
    if (!caseId && /^\d+$/.test(req?.params?.id)){
      caseId = req.params.id;
    }
    let redirectUrl: string = `${paths.common.casesList}?errorCode=${ErrorCode.deleteDraftError}`;
    if (caseId) {
      redirectUrl += `&caseId=${caseId}`;
    } else {
      redirectUrl+= '&caseId=undefined';
    }
    return res.redirect(redirectUrl);
  };
}

function setupCasesListController(updateAppealService: UpdateAppealService): Router {
  const router = Router();
  router.get(paths.common.casesList, getCasesList(updateAppealService));
  const createNewAppealMiddleware = useRedis
    ? [getCreateNewAppeal(updateAppealService), citizenLimiter]
    : [getCreateNewAppeal(updateAppealService)];
  router.post(paths.common.createNewAppeal, createNewAppealMiddleware);
  router.post(paths.common.deleteDraftAppeal, getDeleteDraftAppeal(updateAppealService));
  router.get(paths.common.refreshCasesList, refreshCasesList());
  return router;
}

export {
  setupCasesListController,
  getCasesList,
  getCreateNewAppeal,
  getDeleteDraftAppeal,
  refreshCasesList
};
