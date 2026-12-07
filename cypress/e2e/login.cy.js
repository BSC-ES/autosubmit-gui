describe("login", () => {
  const expid = "a000";

  it("error login", () => {
    cy.intercept(
      "GET",
      `/v4/auth/verify-token`,
      {
        statusCode: 401
      }
    ).as("dummy_response");

    // intercept any login
    cy.intercept(
      "GET",
      `/v4/auth/**/login*`,
      {
        statusCode: 401
      }
    ).as("dummy_login_response");

    cy.visit(`/login?ticket=invalid_ticket`);
    cy.wait(750);

    // span with alert alert-danger should exist
    cy.get(".alert.alert-danger").should("exist");
  })

  it("successful login", () => {
    cy.byPassAuth();

    cy.visit(`/login`);
    cy.wait(500);

    // should be redirected to exactly base url or base url + /
    cy.url().should('match', new RegExp(`^${Cypress.config().baseUrl}/?$`));
  })

  it("redirects unauthenticated user without token to login without flashing home", () => {
    cy.intercept("GET", "/v4/experiments*", {
      fixture: "api/v4/experiments/oneresult.json",
    }).as("getExperiments");

    cy.intercept("GET", "/v4/auth/verify-token", {
      statusCode: 401,
    }).as("verifyToken");

    cy.visit("/");

    cy.url().should("include", "/login");
    cy.get("#search-input").should("not.exist");
    cy.get("nav").should("not.exist");
    cy.get("@getExperiments.all").should("have.length", 0);
  });

  it("does not flash protected content during pending invalid token check", () => {
    window.localStorage.setItem("token", "expired_token");

    let resolveVerify;
    const verifyPending = new Promise((resolve) => {
      resolveVerify = resolve;
    });

    cy.intercept("GET", "/v4/experiments*", {
      fixture: "api/v4/experiments/oneresult.json",
    }).as("getExperiments");

    cy.intercept("GET", "/v4/auth/verify-token", (req) => {
      return verifyPending.then(() => {
        req.reply({
          statusCode: 401,
        });
      });
    }).as("verifyToken");

    cy.visit("/");

    cy.get(".spinner-border").should("exist");
    cy.get("#search-input").should("not.exist");
    cy.get("nav").should("not.exist");
    cy.get("@getExperiments.all").should("have.length", 0);

    cy.then(() => {
      resolveVerify();
    });

    cy.wait("@verifyToken");
    cy.url().should("include", "/login");
    cy.get("@getExperiments.all").should("have.length", 0);
  });

  it("shows loading state while valid token is pending and renders protected page on success", () => {
    window.localStorage.setItem("token", "valid_token");

    let resolveVerify;
    const verifyPending = new Promise((resolve) => {
      resolveVerify = resolve;
    });

    cy.intercept("GET", "/v4/experiments*", {
      fixture: "api/v4/experiments/oneresult.json",
    }).as("getExperiments");

    cy.intercept("GET", "/v4/auth/verify-token", (req) => {
      return verifyPending.then(() => {
        req.reply({
          statusCode: 200,
          body: {
            user: "dummy_user",
            authenticated: true,
          },
        });
      });
    }).as("verifyToken");

    cy.visit("/");

    cy.get(".spinner-border").should("exist");
    cy.get("#search-input").should("not.exist");
    cy.get("nav").should("not.exist");

    cy.then(() => {
      resolveVerify();
    });

    cy.wait("@verifyToken");
    cy.url().should("match", new RegExp(`^${Cypress.config().baseUrl}/?$`));
    cy.get("#search-input").should("exist");
    cy.contains("button", "dummy_user").should("exist");
  });

  it("keeps direct unauthenticated visit to login stable without redirect loop", () => {
    cy.intercept("GET", "/v4/auth/verify-token", {
      statusCode: 401,
    }).as("verifyToken");

    cy.visit("/login");
    cy.wait("@verifyToken");

    cy.url().should("include", "/login");
    cy.contains("button", /Login/i).should("exist");
    cy.get(".alert.alert-danger").should("not.exist");
  });

  it("redirects unauthenticated deep link without flashing protected page", () => {
    cy.intercept("GET", "/v4/auth/verify-token", {
      statusCode: 401,
    }).as("verifyToken");

    cy.visit("/settings");

    cy.url().should("include", "/login");
    cy.contains("User settings").should("not.exist");
    cy.get("nav").should("not.exist");
  });

  it("logs out and remains on login page", () => {
    cy.byPassAuth();

    cy.intercept("GET", "/v4/experiments*", {
      fixture: "api/v4/experiments/oneresult.json",
    }).as("getExperiments");

    cy.visit("/");
    cy.get("#search-input").should("exist");

    cy.intercept("GET", "/v4/auth/verify-token", {
      statusCode: 401,
    }).as("verifyTokenLoggedOut");

    cy.contains("button", "dummy_user").click();
    cy.contains("Logout").click();

    cy.url().should("include", "/login");
    cy.contains("button", /Login/i).should("exist");
  });
}
);