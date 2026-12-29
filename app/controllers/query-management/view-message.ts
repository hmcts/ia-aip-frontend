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
  CLOSURE_REQUEST = 'Awaiting response to closure request',
  AWAITING_CITIZEN_RESPONSE = 'Awaiting your response',
  CITIZEN_RESPONDED = 'You have responded'
}

function getStatus(queries: QmQuery[], parentQuery: QmQuery, isOutgoingComms: boolean): MessageStatus {
  const childQuery = getChildMessage(queries, parentQuery);
  const messageThread = getChildrenMessages(queries, parentQuery);
  if (childQuery?.isClosed == 'Yes') {
    return MessageStatus.CLOSED;
  }
  const indexEven = messageThread.findIndex(q => q === childQuery) % 2 == 0;
  const isClosureRequest: boolean = childQuery?.body?.startsWith(i18n.pages.closeMessage.messageDetailsPrefix);
  if (indexEven && isOutgoingComms) {
    return isClosureRequest ? MessageStatus.CLOSURE_REQUEST : MessageStatus.CITIZEN_RESPONDED;
  } else if (indexEven && !isOutgoingComms) {
    return MessageStatus.TRIBUNAL_RESPONDED;
  } else if (!indexEven && isOutgoingComms) {
    return MessageStatus.AWAITING_CITIZEN_RESPONSE;
  } else {
    return isClosureRequest ? MessageStatus.CLOSURE_REQUEST : MessageStatus.AWAITING_RESPONSE;
  }
}

function getMessageHeading(query: QmQuery, isOutgoingComms: boolean): string {
  const isStaff: boolean = query.isHmctsStaff === 'Yes';
  const isClosureRequest: boolean = query?.body?.startsWith(i18n.pages.closeMessage.messageDetailsPrefix);
  if (!isStaff && isClosureRequest) {
    return i18n.pages.viewMessage.card.closureRequestHeading;
  }
  if (isOutgoingComms) {
    return isStaff ? i18n.pages.viewMessage.card.outgoingCommFollowUpHeading
      : i18n.pages.viewMessage.card.outgoingCommResponseHeading;
  } else {
    return isStaff ? i18n.pages.viewMessage.card.responseHeading
      : i18n.pages.viewMessage.card.followUpHeading;
  }
}

function convertQueriesToTableValues(queries: QmQuery[], idamId: string, isOutgoingComms: boolean) {
  return queries
    .filter(qmQuery => !qmQuery.parentId)
    .filter(parentQuery => (parentQuery.isHmctsStaff === 'Yes') === isOutgoingComms)
    .map(parentQuery => {
        const childQuery = getChildMessage(queries, parentQuery);
        return {
          id: parentQuery.id,
          subject: parentQuery.subject,
          createdBy: getNameFromId(parentQuery, idamId),
          createdOn: formatDate(parentQuery.createdOn, true),
          updatedBy: getNameFromId(childQuery, idamId),
          updatedOn: formatDate(childQuery.createdOn, true),
          status: getStatus(queries, parentQuery, isOutgoingComms)
        };
      }
    );
}

function getViewMessagesPage(req: Request, res: Response, next: NextFunction) {
  const idamId: string = req.idam?.userDetails?.uid || '';
  const citizenQmQueries = (req.session.appeal?.qmLegalRepresentativeQueries?.caseMessages ? [...req.session.appeal.qmLegalRepresentativeQueries.caseMessages] : []);
  const citizenMessages: TableQmMessage[] = convertQueriesToTableValues(citizenQmQueries, idamId, false);
  const outgoingComms: TableQmMessage[] = convertQueriesToTableValues(citizenQmQueries, idamId, true);
  try {
    return res.render('query-management/view-messages.njk', {
      previousPage: paths.common.overview,
      citizenQueries: citizenMessages,
      outgoingComms: outgoingComms
    });
  } catch (e) {
    next(e);
  }
}

function formatQueryForView(query: QmQuery, idamId: string, isOutgoingComms: boolean) {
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
  newQuery.messageHeading = getMessageHeading(query, isOutgoingComms);
  return newQuery;
}

function getViewMessagePage(req: Request, res: Response, next: NextFunction) {
  try {
    deleteTemporaryMessageFields(req);
    const queries = req.session.appeal?.qmLegalRepresentativeQueries?.caseMessages || [];
    const parentQueryId = req.params.id;
    const idamId: string = req.idam?.userDetails?.uid || '';
    const parentQuery: QmQuery = queries.find(q => q.id === parentQueryId);
    if (!parentQuery || !!parentQuery.parentId) {
      return res.redirect(paths.queryManagement.viewMessages);
    }
    const childrenQueries: QmQuery[] = getChildrenMessages(queries, parentQuery);
    const isOutgoingComms: boolean = parentQuery?.isHmctsStaff === 'Yes' || false;

    const parentQueryFormatted: QmQuery = formatQueryForView(parentQuery, idamId, isOutgoingComms);
    const childrenQueriesFormatted: QmQuery[] = childrenQueries.map(q => formatQueryForView(q, idamId, isOutgoingComms));

    const latestChildQueryFormatted = childrenQueriesFormatted.length > 0
      ? childrenQueriesFormatted.at(-1) : parentQueryFormatted;

    const latestChildStatus = getStatus(childrenQueries, parentQuery, isOutgoingComms);

    const renderObj = {
      previousPage: paths.queryManagement.viewMessages,
      parentQuery: parentQueryFormatted,
      childrenQueries: childrenQueriesFormatted,
      latestChildStatus: latestChildStatus,
      followUpPath: getMessagePath(paths.qmFollowUpMessage.permission, parentQuery.id),
      closeMessagePath: getMessagePath(paths.qmCloseMessage.permission, parentQuery.id),
      respondPath: getMessagePath(paths.qmRespondMessage.permission, parentQuery.id)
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
  getMessageHeading,
  convertQueriesToTableValues,
  getViewMessagesPage,
  formatQueryForView,
  getViewMessagePage,
  setupViewMessageController
};
