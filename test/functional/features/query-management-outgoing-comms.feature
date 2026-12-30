@query-management @testy-test
Feature: Query management outgoing comms

#  Scenario: View messages for outgoing comms
#    Given I have logged in as an appellant with email "appealWithOutgoingComms@example.com"
#    And I see "Send a message" link
#    And I see "View messages" link
#    And I should see the new message banner
#    And I check page accessibility
#
#    When I click "View messages" link
#    Then I see "View messages" in title
#    And I should not see the new message banner
#
#    And I should see the table with caption "Messages from you" with 1 row
#    And I should see "Messages from you" table row 1 with values "Query raised by citizen", "Previous representative", "11 November 2026", "Previous representative", "11 November 2026", "Awaiting response"
#
#    And I should see the table with caption "Messages from the Tribunal" with 5 rows
#    And I should see "Messages from the Tribunal" table row 1 with values "Some unresponded message subject", "The Tribunal", "11 November 2026", "The Tribunal", "11 November 2026", "Awaiting your response"
#    And I should see "Messages from the Tribunal" table row 2 with values "Query that has been closed", "The Tribunal", "11 November 2026", "The Tribunal", "11 November 2026", "Closed"
#    And I should see "Messages from the Tribunal" table row 3 with values "Outgoing comms that has been responded to by old rep", "The Tribunal", "11 November 2026", "Previous representative", "11 November 2026", "You have responded"
#    And I should see "Messages from the Tribunal" table row 4 with values "Query that has been followed up", "The Tribunal", "11 November 2026", "The Tribunal", "11 November 2026", "Awaiting your response"
#    And I should see "Messages from the Tribunal" table row 5 with values "Query that has been requested to close", "The Tribunal", "11 November 2026", "You", "11 November 2026", "Awaiting response to closure request"
#    And I check page accessibility
#
#    When I click "Messages from the Tribunal" table row 1 link
#    Then I see "View message" in title
#    And I see 1 query card
#    And I see query card 1 with title "Tribunal message", subject "Some unresponded message subject", details " Some unresponded outgoing comms", attachments "Evidence_File.png", hearingRelated "No", hearing date "", sent by "The Tribunal", sent on "11 November 2026"
#    And I dont see the reviewing message text
#    And I dont see the responded text
#    And I dont see the closed text
#    And I see the send response text
#    And I dont see the reviewing response text
#    And I see the close query request button
#    And I dont see the follow up button
#    And I see the respond button
#    And I check page accessibility
#
#    When I click the back button
#    When I click "Messages from the Tribunal" table row 2 link
#    Then I see "View message" in title
#    And I see 3 query cards
#    And I see query card 1 with title "Tribunal message", subject "Query that has been closed", details "Some outgoing comm that has been responded to and closed", attachments "No documents attached", hearingRelated "No", hearing date "", sent by "The Tribunal", sent on "11 November 2026"
#    And I see query card 2 with title "Your response", subject "", details "Some response", attachments "No documents attached", hearingRelated "", hearing date "", sent by "You", sent on "11 November 2026"
#    And I see query card 3 with title "Tribunal follow-up message", subject "", details "Reason to close this message", attachments "No documents attached", hearingRelated "", hearing date "", sent by "The Tribunal", sent on "12 November 2026"
#    And I dont see the reviewing message text
#    And I dont see the responded text
#    And I see the closed text
#    And I dont see the send response text
#    And I dont see the reviewing response text
#    And I dont see the close query request button
#    And I dont see the follow up button
#    And I dont see the respond button
#    And I check page accessibility
#
#    When I click the back button
#    When I click "Messages from the Tribunal" table row 3 link
#    Then I see "View message" in title
#    And I see 2 query cards
#    And I see query card 1 with title "Tribunal message", subject "Outgoing comms that has been responded to by old rep", details "Some outgoing comm that has been responded to", attachments "No documents attached", hearingRelated "Yes", hearing date "01 January 2027", sent by "The Tribunal", sent on "11 November 2026"
#    And I see query card 2 with title "Your response", subject "", details "Some response to the query", attachments "No documents attached", hearingRelated "", hearing date "", sent by "Previous representative", sent on "11 November 2026"
#    And I dont see the reviewing message text
#    And I dont see the responded text
#    And I dont see the closed text
#    And I dont see the send response text
#    And I see the reviewing response text
#    And I dont see the close query request button
#    And I dont see the follow up button
#    And I dont see the respond button
#    And I check page accessibility
#
#    When I click the back button
#    When I click "Messages from the Tribunal" table row 4 link
#    Then I see "View message" in title
#    And I see 3 query cards
#    And I see query card 1 with title "Tribunal message", subject "Query that has been followed up", details "Some outgoing comm to follow up to details", attachments "No documents attached", hearingRelated "No", hearing date "", sent by "The Tribunal", sent on "11 November 2026"
#    And I see query card 2 with title "Your response", subject "", details "Some response to the query", attachments "No documents attached", hearingRelated "", hearing date "", sent by "You", sent on "11 November 2026"
#    And I see query card 3 with title "Tribunal follow-up message", subject "", details "Some follow up to the response", attachments "No documents attached", hearingRelated "", hearing date "", sent by "The Tribunal", sent on "11 November 2026"
#    And I dont see the reviewing message text
#    And I dont see the responded text
#    And I dont see the closed text
#    And I see the send response text
#    And I dont see the reviewing response text
#    And I see the close query request button
#    And I dont see the follow up button
#    And I see the respond button
#    And I check page accessibility
#
#    When I click the back button
#    When I click "Messages from the Tribunal" table row 5 link
#    Then I see "View message" in title
#    And I see 2 query cards
#    And I see query card 1 with title "Tribunal message", subject "Query that has been requested to close", details "Some outgoing comm to request to close", attachments "No documents attached", hearingRelated "No", hearing date "", sent by "The Tribunal", sent on "11 November 2026"
#    And I see query card 2 with title "Your closure request", subject "", details "Request for message closure. Some details of why I want to close this.", attachments "No documents attached", hearingRelated "", hearing date "", sent by "You", sent on "11 November 2026"
#    And I see the reviewing message text
#    And I dont see the responded text
#    And I dont see the closed text
#    And I dont see the send response text
#    And I dont see the reviewing response text
#    And I dont see the close query request button
#    And I dont see the follow up button
#    And I dont see the respond button
#    And I check page accessibility

  Scenario: Respond to message
    Given I have logged in as an appellant with email "appealWithOutgoingComms@example.com"
    And I see "View messages" link

    When I click "View messages" link
    Then I see "View messages" in title
    And I should see the table with caption "Messages from the Tribunal" with 5 rows
    And I should see "Messages from the Tribunal" table row 1 have status "Awaiting your response"

    When I click "Messages from the Tribunal" table row 1 link
    Then I see "View message" in title
    And I see the respond button
    When I click the "Send a response" button
    Then I see "Message sharing permission" in title
    And I see the message sharing permission page content
    And I check page accessibility

    When I click continue
    Then I should see error "Select the checkbox if you agree that your message can be shared with the other party"
    And I check page accessibility

    When I check the agreement
    And I click continue

    Then I see "Respond to message" in title
    And I see the Respond to message page content
    And I see 0 files uploaded
    And I check page accessibility

    When I click continue
    Then I should see error "Please enter message details"
    And I check page accessibility

    And I enter "Some message details" in the "Response details" textarea
    And I click the "Upload" button
    Then I should not see error "Please enter message details"
    Then I should see error "Select a file"
    And I check page accessibility

    When I upload a document too large
    Then I should see error "The selected file must be smaller than 0.001MB"
    And I check page accessibility

    When I upload a document invalid format
    Then I should see error "The selected file must be a .jpg, .jpeg, .bmp, .tif, .tiff, .png, .pdf, .txt, .doc, .dot, .docx, .dotx, .xls, .xlt, .xla, .xlsx, .xltx, .xlsb, .ppt, .pot, .pps, .ppa, .pptx, .potx, .ppsx, .rtf, .csv"
    And I check page accessibility

    When I upload a valid document
    Then I see 1 files uploaded
    And I check page accessibility

    When I click continue
    Then I see "Check your answers" in title
    And I see "Some message details" for CYA row "Message details" and change link present
    And I see "valid-pdf-file.pdf" for CYA row "Supporting documents" and change link present
    And I check page accessibility

    When I click "Change" link
    Then I see "Respond to message" in title
    And I check page accessibility

    And I delete document 1
    And I wait for 1 second
    And I click continue
    Then I see "Check your answers" in title
    And I see "Some message details" for CYA row "Message details" and change link present
    And I dont see CYA row "Supporting documents"
    And I check page accessibility

    When I click "Confirm and send" button
    Then I should see the Sent message confirmation page
    And I check page accessibility

    When I click on the See your appeal progress link
    And I see "View messages" link

    When I click "View messages" link
    Then I see "View messages" in title
    And I should see "Messages from the Tribunal" table row 1 have status "You have responded"


  Scenario: Request to close outgoing comms
    Given I have logged in as an appellant with email "appealWithOutgoingComms@example.com"
    And I see "View messages" link

    When I click "View messages" link
    Then I see "View messages" in title
    And I should see the table with caption "Messages from the Tribunal" with 5 rows
    And I should see "Messages from the Tribunal" table row 4 have status "Awaiting your response"

    When I click "Messages from the Tribunal" table row 4 link
    Then I see "View message" in title
    And I see the close query request button
    When I click the "Request to close this message" button

    Then I see "Message sharing permission" in title
    And I see the message sharing permission page content
    And I check page accessibility

    When I click continue
    Then I should see error "Select the checkbox if you agree that your message can be shared with the other party"
    And I check page accessibility

    When I check the agreement
    And I click continue

    Then I see "Request closure of message" in title
    And I see the Close query request page content
    And I see 0 files uploaded
    And I check page accessibility

    When I click continue
    Then I should see error "Please enter message details"
    And I check page accessibility

    And I enter "Some message details" in the "Why are you requesting closure of this message?" textarea
    And I click the "Upload" button
    Then I should not see error "Please enter message details"
    Then I should see error "Select a file"
    And I check page accessibility

    When I upload a document too large
    Then I should see error "The selected file must be smaller than 0.001MB"
    And I check page accessibility

    When I upload a document invalid format
    Then I should see error "The selected file must be a .jpg, .jpeg, .bmp, .tif, .tiff, .png, .pdf, .txt, .doc, .dot, .docx, .dotx, .xls, .xlt, .xla, .xlsx, .xltx, .xlsb, .ppt, .pot, .pps, .ppa, .pptx, .potx, .ppsx, .rtf, .csv"
    And I check page accessibility

    When I upload a valid document
    Then I see 1 files uploaded
    And I check page accessibility

    When I click continue
    Then I see "Check your answers" in title
    And I see "Some message details" for CYA row "Message details" and change link present
    And I see "valid-pdf-file.pdf" for CYA row "Supporting documents" and change link present
    And I check page accessibility

    When I click "Change" link
    Then I see "Request closure of message" in title
    And I check page accessibility

    And I delete document 1
    And I wait for 1 second
    And I click continue
    Then I see "Check your answers" in title
    And I see "Some message details" for CYA row "Message details" and change link present
    And I dont see CYA row "Supporting documents"
    And I check page accessibility

    When I click "Confirm and send" button
    Then I should see the Sent message confirmation page
    And I check page accessibility

    When I click on the See your appeal progress link
    And I see "View messages" link

    When I click "View messages" link
    Then I see "View messages" in title
    And I should see "Messages from Tribunal" table row 4 have status "Awaiting response to closure request"

