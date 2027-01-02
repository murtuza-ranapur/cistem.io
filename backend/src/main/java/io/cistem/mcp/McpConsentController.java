package io.cistem.mcp;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;
import org.springframework.security.oauth2.core.endpoint.OAuth2ParameterNames;
import org.springframework.security.oauth2.server.authorization.OAuth2Authorization;
import org.springframework.security.oauth2.server.authorization.OAuth2AuthorizationService;
import org.springframework.security.oauth2.server.authorization.OAuth2TokenType;
import org.springframework.security.oauth2.server.authorization.client.RegisteredClient;
import org.springframework.security.oauth2.server.authorization.client.RegisteredClientRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.util.HtmlUtils;

import java.net.URI;
import java.util.Set;
import java.util.TreeSet;

/**
 * The page an MCP client's authorization request stops at until the signed-in user approves that client.
 * It names the client and where the code will be sent, and posts Allow or Deny back to /oauth2/authorize
 * (see {@link McpAuthConfig#CONSENT_PARAM}). Served on the authorization-server chain, so only a signed-in
 * user reaches it, and only for an authorization request of their own.
 */
@RestController
public class McpConsentController {

    public static final String CONSENT_PATH = "/oauth2/consent";
    private static final OAuth2TokenType STATE = new OAuth2TokenType(OAuth2ParameterNames.STATE);

    private final OAuth2AuthorizationService authorizations;
    private final RegisteredClientRepository clients;

    public McpConsentController(OAuth2AuthorizationService authorizations, RegisteredClientRepository clients) {
        this.authorizations = authorizations;
        this.clients = clients;
    }

    @GetMapping(value = CONSENT_PATH, produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> consent(@RequestParam(OAuth2ParameterNames.CLIENT_ID) String clientId,
                                          @RequestParam(OAuth2ParameterNames.STATE) String state,
                                          @RequestParam(value = OAuth2ParameterNames.SCOPE, required = false) String scope,
                                          Authentication user, HttpServletRequest request) {
        // The state names a pending authorization request; it must be this user's, for this client.
        OAuth2Authorization pending = authorizations.findByToken(state, STATE);
        RegisteredClient client = clients.findByClientId(clientId);
        if (pending == null || client == null || user == null
                || !pending.getPrincipalName().equals(user.getName()) || !pending.getRegisteredClientId().equals(client.getId())) {
            return page(HttpStatus.BAD_REQUEST, "<h1>This request has expired</h1><p>Go back to your MCP client and connect again.</p>");
        }
        OAuth2AuthorizationRequest req = pending.getAttribute(OAuth2AuthorizationRequest.class.getName());
        String redirectHost = redirectHost(req == null ? null : req.getRedirectUri());
        Set<String> scopes = new TreeSet<>();
        if (scope != null) for (String s : scope.split(" ")) if (!s.isBlank()) scopes.add(s);

        String name = client.getClientName() == null || client.getClientName().equals(client.getClientId()) ? "An unnamed app" : client.getClientName();
        if (name.length() > 80) name = name.substring(0, 80) + "…";

        StringBuilder hidden = new StringBuilder()
                .append(input(OAuth2ParameterNames.CLIENT_ID, clientId))
                .append(input(OAuth2ParameterNames.STATE, state));
        CsrfToken csrf = (CsrfToken) request.getAttribute(CsrfToken.class.getName());
        if (csrf != null) hidden.append(input(csrf.getParameterName(), csrf.getToken()));
        StringBuilder scopeInputs = new StringBuilder();
        for (String s : scopes) scopeInputs.append(input(OAuth2ParameterNames.SCOPE, s));

        String body = """
                <h1>Connect %s to cistem.dev?</h1>
                <p>It will be able to read, create, change and delete your diagrams and projects, as you.</p>
                <p class="where">After you allow it, you are sent to <strong>%s</strong>.</p>
                <p class="who">Signed in as <strong>%s</strong>. If you didn't just add cistem.dev to an AI app, choose Deny.</p>
                <div class="buttons">
                  <form method="post" action="/oauth2/authorize">%s%s<input type="hidden" name="%s" value="%s"><button class="allow" type="submit">Allow</button></form>
                  <form method="post" action="/oauth2/authorize">%s<input type="hidden" name="%s" value="deny"><button type="submit">Deny</button></form>
                </div>
                """.formatted(esc(name), esc(redirectHost), esc(user.getName()),
                        hidden, scopeInputs, McpAuthConfig.CONSENT_PARAM, McpAuthConfig.CONSENT_ALLOW,
                        hidden, McpAuthConfig.CONSENT_PARAM);
        return page(HttpStatus.OK, body);
    }

    /** Host (and port, if any) the authorization code will be delivered to, e.g. claude.ai or localhost:33418. */
    static String redirectHost(String redirectUri) {
        if (redirectUri == null) return "an unknown address";
        try {
            URI u = URI.create(redirectUri);
            if (u.getHost() == null) return u.getScheme() == null ? redirectUri : u.getScheme() + ":";
            return u.getPort() == -1 ? u.getHost() : u.getHost() + ":" + u.getPort();
        } catch (IllegalArgumentException e) {
            return redirectUri;
        }
    }

    private static String input(String name, String value) {
        return "<input type=\"hidden\" name=\"" + esc(name) + "\" value=\"" + esc(value) + "\">";
    }

    private static String esc(String s) {
        return HtmlUtils.htmlEscape(s);
    }

    private static ResponseEntity<String> page(HttpStatus status, String body) {
        String html = """
                <!doctype html>
                <html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
                <title>Connect to cistem.dev</title>
                <style>
                  body { font: 16px/1.5 system-ui, sans-serif; background: #f6f7f9; color: #1d2330; margin: 0; }
                  main { max-width: 440px; margin: 12vh auto; background: #fff; border: 1px solid #dde1e7; border-radius: 10px; padding: 28px 32px; }
                  h1 { font-size: 20px; margin: 0 0 12px; overflow-wrap: anywhere; }
                  p { margin: 0 0 12px; overflow-wrap: anywhere; }
                  .who { color: #5b6473; font-size: 14px; }
                  .buttons { display: flex; gap: 12px; margin-top: 20px; }
                  button { font: inherit; padding: 8px 20px; border-radius: 6px; border: 1px solid #c3c9d3; background: #fff; cursor: pointer; }
                  button.allow { background: #1d4ed8; border-color: #1d4ed8; color: #fff; }
                </style></head>
                <body><main>%s</main></body></html>
                """.formatted(body);
        return ResponseEntity.status(status).cacheControl(CacheControl.noStore()).contentType(MediaType.TEXT_HTML).body(html);
    }
}
