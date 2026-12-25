describe("stats view navigation", () => {
  const expid = "a6zi";
  before(() => {
    cy.byPassAuth();
    
    cy.intercept("GET", "/v3/stats/*/*/*", {
      fixture: "api/v3/stats/any0.json",
    }).as("dummy_response");

    cy.visit(`/experiment/${expid}/stats`);
  });

  it("navigate", () => {
    cy.contains("Get Statistics").click();
    cy.get("select").should("have.value", "Any");
    cy.url().should("include", `section=Any`);
    cy.url().should("include", `hours=0`);
    cy.contains("Start of experiment").should("exist");
  });
});

describe("stats view HTTP error management", () => {
  const expid = "a6zi";

  beforeEach(() => {
    cy.byPassAuth();

    cy.intercept("GET", `/v4/experiments/${expid}/jobs`, {
      statusCode: 200,
      body: { jobs: [] },
    }).as("getJobs");
  });

  it("shows the API error message on HTTP error responses", () => {
    const errorMessage = `Experiment with expid '${expid}' not found.`;

    cy.intercept("GET", `/v3/stats/${expid}/*/*`, {
      statusCode: 404,
      body: {
        error: true,
        error_message: errorMessage,
      },
    }).as("statsError");

    cy.visit(`/experiment/${expid}/stats`);
    cy.contains("Get Statistics").click();

    cy.wait("@statsError");

    cy.get(".alert-danger")
      .should("be.visible")
      .and("contain.text", errorMessage);
  });

  it("shows the error message when API returns error in a 200 payload", () => {
    const errorMessage = `Could not retrieve statistics for '${expid}'.`;

    cy.intercept("GET", `/v3/stats/${expid}/*/*`, {
      statusCode: 200,
      body: {
        error: true,
        error_message: errorMessage,
      },
    }).as("statsLegacyError");

    cy.visit(`/experiment/${expid}/stats`);
    cy.contains("Get Statistics").click();

    cy.wait("@statsLegacyError");

    cy.get(".alert-danger")
      .should("be.visible")
      .and("contain.text", errorMessage);
  });

  it("falls back to Unknown error when HTTP error has no error_message", () => {
    cy.intercept("GET", `/v3/stats/${expid}/*/*`, {
      statusCode: 500,
      body: {},
    }).as("statsServerError");

    cy.visit(`/experiment/${expid}/stats`);
    cy.contains("Get Statistics").click();

    cy.wait("@statsServerError");

    cy.get(".alert-danger")
      .should("be.visible")
      .and("contain.text", "Unknown error");
  });
});
