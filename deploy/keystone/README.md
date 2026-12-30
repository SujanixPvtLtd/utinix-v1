# deploy/keystone/

`themes/utinix` is the Keycloak theme for the sign-in pages. `cli/utinix keystone up` mounts it into
the dev Keycloak, and makes the container again when it was started without this folder.

The pages are Keycloak's own templates (`parent=base`) with our stylesheet and texts, so a Keycloak
upgrade brings its template fixes with it. After an upgrade, look at every page once.

`login/resources/img/sign-in-art.svg` is the source of the sign-in picture. The web apps cannot
import from here, so `web/chat/src/assets/` and `web/admin/src/assets/` hold copies: change this
file, then copy it over both.

## Known accessibility exceptions

Owner: Keystone. Review at each Keycloak upgrade.

axe reports these on Keycloak's templates. Fixing them means keeping our own copy of
`template.ftl` and the form templates, and merging Keycloak's security fixes into it by hand.

| Finding | Where |
|---|---|
| No `main` landmark, so content is outside landmarks (`region`) | Every page |
| Positive `tabindex` values | The username and password form, the security-key problem page and the sign-out page |
| No heading | The code and security-key pages |
