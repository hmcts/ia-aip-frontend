import axios from 'axios';
import config from 'config';
import Logger, { getLogLabel } from '../utils/logger';
import { asBooleanValue } from '../utils/utils';
import { SecurityHeaders } from './authentication-service';

const ccdBaseUrl: string = config.get('ccd.apiUrl');
const jurisdictionId: string = config.get('ccd.jurisdictionId');
const caseType: string = config.get('ccd.caseType');
const timelineEnabled = asBooleanValue(config.get('features.timelineEnabled'));

const logger: Logger = new Logger();
const logLabel: string = getLogLabel(__filename);

function extractHistoryDetails(historyEvents: any[]): HistoryEvent[] {
  return historyEvents
    .filter(event => event.id !== 'editAppeal')
    .filter(event => event.id !== 'editAipHearingRequirements')
    .map(event => ({
      id: event.id,
      event: {
        eventName: event.event_name,
        description: event.description
      },
      user: {
        id: event.user_id,
        lastName: event.user_last_name,
        firstName: event.user_first_name
      },
      createdDate: event.created_date,
      caseTypeVersion: event.case_type_version,
      state: {
        id: event.state_id,
        name: event.state_name
      },
      data: event.data
    }));
}

function generateSupplementaryId(): Record<string, Record<string, string>> {
  const serviceId: Record<string, string> = {};
  serviceId['HMCTSServiceId'] = 'BFA1';
  const request: Record<string, Record<string, string>> = {};
  request['$set'] = serviceId;
  return request;
}

class CcdService {
  private createOptions(userId: string, headers: SecurityHeaders) {
    return {
      validateStatus: () => true,
      headers: {
        Authorization: headers.userToken,
        ServiceAuthorization: headers.serviceToken,
        'content-type': 'application/json',
        UserId: userId // Hack param to prove RIA-5761.
      }
    };
  }

  async startCreateCase(userId: string, headers: SecurityHeaders): Promise<StartEventResponse> {
    const url = `${ccdBaseUrl}/citizens/${userId}/jurisdictions/${jurisdictionId}/case-types/${caseType}/event-triggers/startAppeal/token`;
    const options = this.createOptions(
      userId,
      headers
    );
    const response = await axios.get(url, options);
    return response.data;
  }

  async submitCreateCase(userId: string, headers: SecurityHeaders, startEvent: SubmitEventData): Promise<CcdCaseDetails> {
    const url = `${ccdBaseUrl}/citizens/${userId}/jurisdictions/${jurisdictionId}/case-types/${caseType}/cases?ignore-warning=true`;
    const options: any = this.createOptions(
      userId,
      headers
    );

    const response = await axios.post(url, startEvent, options);
    if (!response.status.toString().startsWith('2')) {
      logger.exception(`Failed to create case for user ${userId}. Status: ${response.status},
       Data: ${JSON.stringify(response.data)}`, logLabel);
      throw new Error(`Failed to create case. Status: ${response.status}`);
    }
    return response.data;
  }

  async startUpdateAppeal(userId: string, caseId: string, eventId: string, headers: SecurityHeaders, isCaseworker: boolean = false): Promise<StartEventResponse> {
    const url = `${ccdBaseUrl}/${isCaseworker ? 'caseworkers' : 'citizens'}/${userId}/jurisdictions/${jurisdictionId}/case-types/${caseType}/cases/${caseId}/event-triggers/${eventId}/token`;
    const options = this.createOptions(
      userId,
      headers
    );
    const response = await axios.get(url, options);
    logger.trace(`startUpdateAppeal response - status: ${response?.status}, hasToken: ${!!response.data?.token}, eventId: ${response.data?.event_id}`, logLabel);
    if (response?.status && !response.status.toString().startsWith('2')) {
      logger.exception(`startUpdateAppeal failed - status: ${response.status}, data: ${JSON.stringify(response.data)}`, logLabel);
    }
    return response.data;
  }

  async submitUpdateAppeal(userId: string, caseId: string, headers: SecurityHeaders, event: SubmitEventData, isCaseworker: boolean = false): Promise<CcdCaseDetails> {
    const url = `${ccdBaseUrl}/${isCaseworker ? 'caseworkers' : 'citizens'}/${userId}/jurisdictions/${jurisdictionId}/case-types/${caseType}/cases/${caseId}/events`;
    const options: any = this.createOptions(
      userId,
      headers
    );

    const response = await axios.post(url, event, options);
    logger.trace(`submitUpdateAppeal response - status: ${response?.status}, hasData: ${!!response.data}, hasCaseData: ${!!response.data?.case_data}`, logLabel);
    if (response?.status && !response.status.toString().startsWith('2')) {
      logger.exception(`submitUpdateAppeal failed - status: ${response.status}, data: ${JSON.stringify(response.data)}`, logLabel);
    }
    return response.data;
  }

  async loadCasesListForUser(userId: string, headers: SecurityHeaders): Promise<ES<CcdCaseDetails>> {
    const query = {
      query: { match_all: {} },
      _source: ['reference', 'data.appealReferenceNumber', 'state', 'data.appellantGivenNames', 'data.appellantFamilyName', 'data.nlrDetails.idamId'],
      sort: [{ id: { order: 'asc' } }]
    };
    const url = `${ccdBaseUrl}/searchCases?ctid=${caseType}`;
    const options: any = this.createOptions(
      userId,
      headers
    );

    const response = await axios.post(url, query, options);
    return response.data;
  }

  async loadCaseById(userId: string, caseId: string, headers: SecurityHeaders): Promise<CcdCaseDetails> {
    const url = `${ccdBaseUrl}/citizens/${userId}/jurisdictions/${jurisdictionId}/case-types/${caseType}/cases/${caseId}`;
    const options = this.createOptions(userId, headers);
    const response = await axios.get(url, options);
    return response.data;
  }

  async retrieveCaseHistoryV2(userId: string, caseId: string, headers: SecurityHeaders): Promise<any> {
    const url = `${ccdBaseUrl}/cases/${caseId}/events`;
    const options = this.createOptions(
      userId,
      headers
    );
    // The following extra headers are needed to use the v2 endpoint
    options.headers['accept'] = 'application/vnd.uk.gov.hmcts.ccd-data-store-api.case-events.v2+json;charset=UTF-8';
    options.headers['experimental'] = 'true';

    const response = await axios.get(url, options);
    return response.data;
  }

  async createCase(user: IdamDetails, headers: SecurityHeaders): Promise<CcdCaseDetails> {
    const startEventResponse = await this.startCreateCase(user.uid, headers);
    const supplementaryDataRequest = generateSupplementaryId();

    return this.submitCreateCase(user.uid, headers, {
      event: {
        id: startEventResponse.event_id,
        summary: 'Create case AIP',
        description: 'Create case AIP'
      },
      data: {
        journeyType: 'aip',
        appellantGivenNames: user.given_name,
        appellantFamilyName: user.family_name
      },
      event_token: startEventResponse.token,
      ignore_warning: true,
      supplementary_data_request: supplementaryDataRequest
    });
  }

  async updateAppeal(event, userId: string, updatedCase: CcdCaseDetails, headers: SecurityHeaders, isCaseworker: boolean = false): Promise<CcdCaseDetails> {
    logger.trace(`Received call to update appeal with event '${event.id}', user '${userId}', updatedCase.id '${updatedCase.id}' `, logLabel);
    logger.trace(`updateAppeal - updatedCase.case_data keys: ${Object.keys(updatedCase.case_data || {}).join(', ')}`, logLabel);
    const updateEventResponse = await this.startUpdateAppeal(userId, updatedCase.id, event.id, headers, isCaseworker);
    logger.trace(`Submitting update appeal case with event '${event.id}', token received: ${!!updateEventResponse?.token}`, logLabel);
    const supplementaryDataRequest = generateSupplementaryId();

    return this.submitUpdateAppeal(userId, updatedCase.id, headers, {
      event: {
        id: updateEventResponse.event_id,
        summary: event.summary,
        description: event.description
      },
      data: updatedCase.case_data,
      event_token: updateEventResponse.token,
      ignore_warning: true,
      supplementary_data_request: supplementaryDataRequest
    }, isCaseworker);
  }

  async validateMidEvent(midEventDetails: MidEventDetails, pageId: string, userId: string, headers: SecurityHeaders): Promise<MidEventResponse> {
    const url = `${ccdBaseUrl}/citizens/${userId}/jurisdictions/${jurisdictionId}/case-types/${caseType}/validate?pageId=${pageId}`;
    const options: any = this.createOptions(
        userId,
        headers
    );

    try {
      return await axios.post(url, midEventDetails, options);
    } catch (e) {
      return e.response;
    }
  }

  async getCaseHistory(userId: string, caseId: string, headers: SecurityHeaders): Promise<HistoryEvent[]> {
    logger.trace(`Loading history for case with ID ${caseId}`, logLabel);
    let history = [];
    if (timelineEnabled) {
      const historyResponse = await this.retrieveCaseHistoryV2(userId, caseId, headers);
      const events = historyResponse.auditEvents || [];
      history = extractHistoryDetails(events);
    }
    return history;
  }
}

interface ES<T> {
  length: number;
  cases: T[];
  total: number;
}

export {
  CcdService
};
