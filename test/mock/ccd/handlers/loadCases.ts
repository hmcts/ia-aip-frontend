import { Mockttp } from 'mockttp';
import mockData from '../mock-case-data';

const usersToCaseData: Record<string, any[]> = {
  '1': [],
  '2': [mockData.partialAppealStartedCaseData],
  '3': [mockData.appealSubmittedCaseData],
  '4': [mockData.awaitingReasonsForAppealCaseData],
  '5': [mockData.partialAwaitingReasonsForAppealCaseData],
  '6': [mockData.clarifyingQuestionsCaseData],
  '7': [mockData.awaitingReasonsForAppealCaseDataWithTimeExtension],
  '8': [mockData.clarifyingQuestionsCaseDataWithTimeExtensions],
  '9': [mockData.awaitingCmaRequirements],
  '10': [mockData.awaitingCmaRequirementsWithTimeExtensions],
  '11': [mockData.submittedCmaRequirements],
  '12': [mockData.cmaListed],
  '17': [mockData.uploadAddendumEvidence],
  '18': [mockData.decided],
  '19': [mockData.ftpaOutOfTimeApplicationStarted],
  '21': [mockData.appealWithHomeOfficeReference],
  '22': [mockData.appealWithHomeOfficeDetails],
  '23': [mockData.appealWithHomeOfficeDetailsAndName],
  '24': [mockData.appealWithHomeOfficeDetailsNameAndDateOfBirth],
  '25': [mockData.appealWithHomeOfficeDetailsNameDateOfBirthAndNationality],
  '26': [mockData.appealWithHomeOfficeDetailsNameDateOfBirthNationalityAndAddress],
  '28': [mockData.outOfTimeAppealWithReasonForBeingLateAnEvidence],
  '29': [mockData.appealWithHomeOfficeDetailsNameDateOfBirthNationalityAddressAndReasonForAppeal],
  '30': [mockData.appealWithHomeOfficeDetailsNameDateOfBirthNationalityAndReasonForAppeal],
  '31': [mockData.euOrEUSSOrHUAppealWithHomeOfficeDetailsNameDateOfBirthNationalityAddressAndReasonForAppeal],
  '32': [mockData.endedAppeal],
  '33': [mockData.outOfTimeDecisionGranted],
  '34': [mockData.outOfTimeDecisionRejected],
  '35': [mockData.outOfTimeDecisionInTime],
  '36': [mockData.appealUpToFeeChoice],
  '37': [mockData.appealSubmittedSTF24W],
  '38': [mockData.lateAppealSubmittedSTF24W],
  '39': [mockData.awaitingRespondentEvidenceSTF24W],
  '40': [mockData.listingSTF24W],
  '41': [mockData.awaitingReasonsForAppealSTF24W],
  '42': [mockData.reasonsForAppealSubmittedSTF24W],
  '43': [mockData.caseUnderReviewSTF24W],
  '44': [mockData.respondentReviewSTF24W],
  '45': [mockData.decisionMaintainedSTF24W],
  '46': [mockData.awaitingReasonsForAppealPartialSTF24W],
  '47': [mockData.prepareForHearingSTF24W],
  '48': [mockData.finalBundlingSTF24W],
  '49': [mockData.pendingPaymentSTF24W],
  '50': [mockData.submitHearingRequirementsSTF24W],
  '51': [mockData.clarifyingQuestionsSTF24W],
  '52': [mockData.startAppealUpToHasSponsorOrNlr],
  '53': [mockData.appealSubmittedWithNlrEmailWithoutSponsor],
  '54': [mockData.appealSubmittedWithNlrEmailWithSponsor],
  '55': [mockData.appealSubmittedWithNlrDetails],
  '56': [mockData.appealSubmittedWithNlrDetails2],
  '57': [mockData.appealSubmittedWithNlrId],
  '58': [mockData.appealSubmittedWithNlrId2],
  '59': [mockData.appealSubmittedWithNlrIdWithSponsor],
  '60': [mockData.appealSubmittedWithNoNlrDetails],
  '61': [mockData.appealSubmittedWithNlrIdWithSponsor2],
  '62': [mockData.appealSubmittedWithNlrId2],
  '63': [mockData.appealSubmittedWithNlrId3],
  '64': [mockData.appealSubmittedWithNlrId],
  '65': [mockData.startAppealUpToHasSponsorOrNlr2],
  '66': [mockData.startAppealUpToHasSponsorOrNlr3],
  '67': [mockData.startAppealUpToHasSponsorOrNlr4],
  '68': [mockData.submitHearingRequirementsAccessNeedsCompleted],
  '69': [mockData.submitHearingRequirementsAccessNeedsCompletedNlrAttending],
  '70': [mockData.submitHearingRequirementsAccessNeedsCompletedNoActiveNlr],
  '71': [mockData.appealSubmittedWithQueries],
  '72': [mockData.appealSubmittedWithOutgoingComms],
  '1001': [mockData.multipleAppealCase1001],
  '1002': [mockData.multipleAppealCase1002],
  '1003': [mockData.multipleAppealCase1003],
};

export async function setupLoadCases(server: Mockttp) {
  // Handler for loading a single case by ID
  await server.forGet(
    /\/citizens\/([^/]+)\/jurisdictions\/([^/]+)\/case-types\/([^/]+)\/cases\/(\d+)$/
  ).thenCallback(async (request) => {
    const match = request.url.match(
      /\/citizens\/([^/]+)\/jurisdictions\/([^/]+)\/case-types\/([^/]+)\/cases\/(\d+)$/
    );
    const caseId = match ? match[4] : undefined;
    if (!caseId) {
      return {
        statusCode: 400,
        json: { error: 'Missing caseId param' }
      };
    }
    // Search all cases across all users to find the case by ID
    const allCases = Object.values(usersToCaseData).flat();
    const caseData = allCases.find((c: any) => String(c.id) === caseId);
    if (caseData) {
      return {
        statusCode: 200,
        json: caseData
      };
    }
    return {
      statusCode: 404,
      json: { error: 'Case not found' }
    };
  });

  // Handler for listing all cases for a user
  await server.forGet(
    /\/citizens\/([^/]+)\/jurisdictions\/([^/]+)\/case-types\/([^/]+)\/cases$/
  ).thenCallback(async (request) => {
    const match = request.url.match(
      /\/citizens\/([^/]+)\/jurisdictions\/([^/]+)\/case-types\/([^/]+)\/cases$/
    );
    const userId = match ? match[1] : undefined;
    if (!userId) {
      return {
        statusCode: 400,
        json: { error: 'Missing userId param' }
      };
    }
    return {
      statusCode: 200,
      json: usersToCaseData[userId] ?? []
    };
  });
}
