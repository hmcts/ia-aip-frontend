export default {
  'id': 72,
  'jurisdiction': 'IA',
  'state': 'appealSubmitted',
  'version': 5,
  'case_type_id': 'Asylum',
  'created_date': '2020-02-12T10:41:51.55',
  'last_modified': '2020-02-12T10:43:14.23',
  'case_data': {
    'appellantHasFixedAddress': 'Yes',
    'subscriptions': [{
      'id': 'ce208f30-0aae-41a1-95a6-8b79333fa274',
      'value': { 'email': 'alejandro@example.net', 'wantsSms': 'No', 'subscriber': 'appellant', 'wantsEmail': 'Yes' }
    }],
    'appellantDateOfBirth': '2019-01-01',
    'appellantAddress': {
      'County': '',
      'Country': 'United Kingdom',
      'PostCode': 'W1W 7RT',
      'PostTown': 'LONDON',
      'AddressLine1': '60 GREAT PORTLAND STREET',
      'AddressLine2': ''
    },
    'appealType': 'protection',
    'appellantGivenNames': 'aa',
    'journeyType': 'aip',
    'appellantFamilyName': 'asd',
    'appellantNationalities': [{ 'id': '39dd0f68-aa9f-41b0-99a8-e553e1ce0fb1', 'value': { 'code': 'AX' } }],
    'homeOfficeDecisionDate': '2020-02-10',
    'searchPostcode': 'W1W 7RT',
    'submissionOutOfTime': 'No',
    'homeOfficeReferenceNumber': 'A1234567',
    'cmaRequirements': {},
    'qmLegalRepresentativeQueries': {
      'roleOnCase': '',
      'caseMessages': [
        {
          'id': '656685e2-c0f9-48a7-b158-5215dd7cbb1c',
          'value': {
            'id': '1',
            'body': 'Some unresponded outgoing comms',
            'name': 'Internal Username',
            'subject': 'Some unresponded message subject',
            'isHearingRelated': 'No',
            'isHmctsStaff': 'Yes',
            'createdBy': '12344321',
            'createdOn': '2026-11-11T14:54:51.265Z',
            'attachments': [
              {
                'id': '5e742744-9928-4dfc-a3d1-cd28e723ae94',
                'value': {
                  'document_url': 'http://dm-store:4506/documents/086bdfd6-b0cc-4405-8332-cf1288f38aa2',
                  'document_filename': 'Evidence_File.png',
                  'document_binary_url': 'http://dm-store:4506/documents/086bdfd6-b0cc-4405-8332-cf1288f38aa2/binary'
                }
              }
            ],
          }
        },
        {
          'id': 'ab077b67-7ec4-4872-ab5d-e188584ab0c5',
          'value': {
            'id': '2',
            'body': 'Some outgoing comm that has been responded to and closed',
            'name': 'Internal Username',
            'isHmctsStaff': 'Yes',
            'isHearingRelated': 'No',
            'subject': 'Query that has been closed',
            'createdBy': '12344321',
            'createdOn': '2026-11-11T14:55:40.752Z',
            'attachments': [],
          }
        },
        {
          'id': 'ab077b67-7ec4-4872-ab5d-e188584ab0c5',
          'value': {
            'id': '3',
            'body': 'Some response',
            'name': 'Some appellant',
            'isHmctsStaff': 'No',
            'createdBy': '72',
            'createdOn': '2026-11-11T14:55:40.752Z',
            'attachments': [],
            'parentId': '2'
          }
        },
        {
          'id': 'ab077b67-7ec4-4872-ab5d-e188584ab0c5',
          'value': {
            'id': '111',
            'body': 'Reason to close this message',
            'name': 'Internal Username',
            'isHmctsStaff': 'Yes',
            'createdBy': '1234-1234-1234-1234',
            'createdOn': '2026-11-12T14:55:40.752Z',
            'attachments': [],
            'isClosed': 'Yes',
            'parentId': '2'
          }
        },
        {
          'id': '08f0d92d-200d-4e35-a8f7-ce2148e58ea0',
          'value': {
            'id': '4',
            'body': 'Some outgoing comm that has been responded to',
            'name': 'Internal Username',
            'isHmctsStaff': 'Yes',
            'subject': 'Outgoing comms that has been responded to by old rep',
            'createdBy': '12344321',
            'createdOn': '2026-11-11T15:10:52.860Z',
            'attachments': [],
            'hearingDate': '2027-01-01',
            'isHearingRelated': 'Yes'
          }
        },
        {
          'id': '08f0d92d-200d-4e35-a8f7-ce2148e58ea0',
          'value': {
            'id': '5',
            'body': 'Some response to the query',
            'isHmctsStaff': 'No',
            'name': 'Some OtherAppellant',
            'createdBy': '1234',
            'createdOn': '2026-11-11T15:10:52.860Z',
            'attachments': [],
            'parentId': '4'
          }
        },
        {
          'id': '08f0d92d-200d-4e35-a8f7-ce2148e58ea0',
          'value': {
            'id': '6',
            'body': 'Some outgoing comm to follow up to details',
            'name': 'Internal Username',
            'isHmctsStaff': 'Yes',
            'subject': 'Query that has been followed up',
            'createdBy': '12344321',
            'createdOn': '2026-11-11T15:10:52.860Z',
            'attachments': [],
            'isHearingRelated': 'No'
          }
        },
        {
          'id': '08f0d92d-200d-4e35-a8f7-ce2148e58ea0',
          'value': {
            'id': '7',
            'body': 'Some response to the query',
            'isHmctsStaff': 'No',
            'name': 'Some appellant',
            'createdBy': '72',
            'createdOn': '2026-11-11T15:10:52.860Z',
            'attachments': [],
            'parentId': '6'
          }
        },
        {
          'id': '08f0d92d-200d-4e35-a8f7-ce2148e58ea0',
          'value': {
            'id': '8',
            'body': 'Some follow up to the response',
            'isHmctsStaff': 'Yes',
            'name': 'Internal Username',
            'createdBy': '12344321',
            'createdOn': '2026-11-11T15:10:52.860Z',
            'attachments': [],
            'parentId': '6'
          }
        },
        {
          'id': '08f0d92d-200d-4e35-a8f7-ce2148e58ea0',
          'value': {
            'id': '9',
            'body': 'Some outgoing comm to request to close',
            'name': 'Internal Username',
            'isHmctsStaff': 'Yes',
            'subject': 'Query that has been requested to close',
            'createdBy': '12344321',
            'createdOn': '2026-11-11T15:10:52.860Z',
            'attachments': [],
            'isHearingRelated': 'No'
          }
        },
        {
          'id': '08f0d92d-200d-4e35-a8f7-ce2148e58ea0',
          'value': {
            'id': '11',
            'body': 'Request for message closure. Some details of why I want to close this.',
            'name': 'Some appellant',
            'isHmctsStaff': 'No',
            'createdBy': '72',
            'createdOn': '2026-11-11T15:10:52.860Z',
            'attachments': [],
            'parentId': '9'
          }
        },
        {
          'id': 'ab077b67-7ec4-4871-ab5d-e188584ab0c5',
          'value': {
            'id': '12',
            'body': 'Some query from citizen',
            'name': 'Some appellant',
            'isHearingRelated': 'No',
            'subject': 'Query raised by citizen',
            'createdBy': '71',
            'createdOn': '2026-11-11T14:55:40.752Z',
            'attachments': [],
          }
        }
      ]
    }
  }
};
