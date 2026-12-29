import { NextFunction, Request, Response, Router } from 'express';
import i18n from '../../../locale/en.json';
import { paths } from '../../paths';
import { addDaysAndFormat, formatDate } from '../../utils/date-utils';
import { deleteTemporaryMessageFields } from '../../utils/utils';
import { getNameFromId, getMessagePath } from './common-message-functions';

function getParentMessage(queries: QmQuery[], query: QmQuery): QmQuery {
  return queries.find(({ id }) => id === query.parentId) ?? query;
}

function getChildrenMessages(queries: QmQuery[], query: QmQuery) {
  return queries
    .filter(qmQuery => qmQuery?.parentId === query.id)
    .sort((a, b) => new Date(a.createdOn).getTime() - new Date(b.createdOn).getTime());
}

function getChildMessage(queries: QmQuery[], query: QmQuery) {
  const sortedChildren: QmQuery[] = getChildrenMessages(queries, query);
  if (sortedChildren.length > 0) {
    return sortedChildren.at(-1);
  }
  return query;
}

export enum MessageStatus {
  CLOSED = 'Closed',
  AWAITING_RESPONSE = 'Awaiting response',
  TRIBUNAL_RESPONDED = 'Tribunal has responded',
  CLOSURE_REQUEST = 'Awaiting response to closure request'
}

function getStatus(queries: QmQuery[], parentQuery: QmQuery): MessageStatus {
  const childQuery = getChildMessage(queries, parentQuery);
  const messageThread = getChildrenMessages(queries, parentQuery);
  if (childQuery?.isClosed == 'Yes') {
    return MessageStatus.CLOSED;
  }
  const index = messageThread.findIndex(q => q === childQuery);
  if (index % 2 == 0) {
    return MessageStatus.TRIBUNAL_RESPONDED;
  } else {
    return childQuery?.body?.startsWith(i18n.pages.closeMessage.messageDetailsPrefix)
      ? MessageStatus.CLOSURE_REQUEST : MessageStatus.AWAITING_RESPONSE;
  }
}

function getMessageHeading(query: QmQuery): string {
  if (query.isHmctsStaff === 'Yes') {
    return i18n.pages.viewMessage.card.responseHeading;
  } else {
    return query?.body?.startsWith(i18n.pages.closeMessage.messageDetailsPrefix)
      ? i18n.pages.viewMessage.card.closureRequestHeading : i18n.pages.viewMessage.card.followUpHeading;
  }
}

function convertQueriesToTableValues(queries: QmQuery[], idamId: string) {
  return queries
    .filter(qmQuery => !qmQuery.parentId)
    .map(parentQuery => {
        const childQuery = getChildMessage(queries, parentQuery);
        return {
          id: parentQuery.id,
          subject: parentQuery.subject,
          createdBy: getNameFromId(parentQuery, idamId),
          createdOn: formatDate(parentQuery.createdOn, true),
          updatedBy: getNameFromId(childQuery, idamId),
          updatedOn: formatDate(childQuery.createdOn, true),
          status: getStatus(queries, parentQuery)
        };
      }
    );
}

function getViewMessagesPage(req: Request, res: Response, next: NextFunction) {
  const idamId: string = req.idam?.userDetails?.uid || '';
  const citizenQmQueries = req.session.appeal?.qmLegalRepresentativeQueries?.caseMessages ? [...req.session.appeal.qmLegalRepresentativeQueries.caseMessages] : [];
  const citizenMessages: TableQmMessage[] = convertQueriesToTableValues(citizenQmQueries, idamId);
  try {
    return res.render('query-management/view-messages.njk', {
      previousPage: paths.common.overview,
      citizenQueries: citizenMessages
    });
  } catch (e) {
    next(e);
  }
}

function formatQueryForView(query: QmQuery, idamId: string) {
  const newQuery: QmQuery = { ...query };
  if (query.hearingDate) {
    newQuery.hearingDate = formatDate(newQuery.hearingDate, true);
  }
  if (query.createdOn) {
    newQuery.createdOn = formatDate(newQuery.createdOn, true);
  }
  if (query.createdBy) {
    newQuery.name = getNameFromId(newQuery, idamId);
  }
  newQuery.messageHeading = getMessageHeading(query);
  return newQuery;
}

function getViewMessagePage(req: Request, res: Response, next: NextFunction) {
  try {
    deleteTemporaryMessageFields(req);
    const queries = req.session.appeal?.qmLegalRepresentativeQueries?.caseMessages || [];
    const parentQueryId = req.params.id;
    const idamId: string = req.idam?.userDetails?.uid || '';
    const parentQuery: QmQuery = queries.find(q => q.id === parentQueryId);
    if (!parentQuery) {
      return res.redirect(paths.queryManagement.viewMessages);
    }
    const childrenQueries: QmQuery[] = getChildrenMessages(queries, parentQuery);
    const latestChildQuery = childrenQueries.length > 0 ? childrenQueries.at(-1) : parentQuery;

    const parentQueryFormatted: QmQuery = formatQueryForView(parentQuery, idamId);
    const childrenQueriesFormatted: QmQuery[] = childrenQueries.map(q => formatQueryForView(q, idamId));

    const latestChildQueryFormatted = childrenQueriesFormatted.length > 0
      ? childrenQueriesFormatted.at(-1) : parentQueryFormatted;

    const latestChildStatus = getStatus(childrenQueries, parentQuery);

    const renderObj = {
      previousPage: paths.queryManagement.viewMessages,
      parentQuery: parentQueryFormatted,
      childrenQueries: childrenQueriesFormatted,
      latestChildStatus: latestChildStatus,
      followUpPath: getMessagePath(paths.queryManagement.followUpMessage.permission, parentQuery.id),
      closeMessagePath: getMessagePath(paths.queryManagement.closeMessage.message, parentQuery.id)
    };
    if (latestChildStatus === MessageStatus.CLOSED) {
      renderObj['closedMessageDate'] = latestChildQueryFormatted.createdOn;
    } else {
      renderObj['responseByDate'] = addDaysAndFormat(latestChildQueryFormatted.createdOn, 10, true);
    }

    return res.render('query-management/view-message.njk', renderObj);
  } catch (e) {
    next(e);
  }
}

function setupViewMessageController(middleware: Middleware[]): Router {
  const router = Router();
  router.get(paths.queryManagement.viewMessages, middleware, getViewMessagesPage);
  router.get(paths.queryManagement.viewMessage, middleware, getViewMessagePage);
  return router;
}

export {
  getParentMessage,
  getChildMessage,
  getChildrenMessages,
  getStatus,
  convertQueriesToTableValues,
  getViewMessagesPage,
  formatQueryForView,
  getViewMessagePage,
  setupViewMessageController
};
