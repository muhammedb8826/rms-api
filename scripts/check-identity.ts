import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';
import { exchange } from '../src/modules/auth/keycloak';
async function test() {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = await exportJWK(publicKey);
  let token = '';
  const mock = createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify(
        req.url?.endsWith('/certs')
          ? { keys: [{ ...jwk, kid: 'local' }] }
          : { id_token: token },
      ),
    );
  });
  await new Promise<void>((resolve) => mock.listen(0, '127.0.0.1', resolve));
  try {
    const address = mock.address();
    assert.ok(address && typeof address === 'object');
    const issuer = (process.env.KEYCLOAK_ISSUER =
      'http://127.0.0.1:' + address.port);
    const client = (process.env.KEYCLOAK_CLIENT_ID = 'test');
    const dto = {
      nonce: 'a'.repeat(43),
      code: 'test',
      verifier: 'b'.repeat(43),
    };
    function sign(email_verified = true, aud = client) {
      return new SignJWT({
        nonce: dto.nonce,
        email: 'Owner@Example.org',
        email_verified,
      })
        .setProtectedHeader({ kid: 'local', alg: 'RS256' })
        .setIssuer(issuer)
        .setSubject('test')
        .setAudience(aud)
        .setIssuedAt()
        .setExpirationTime('1m')
        .sign(privateKey);
    }
    token = await sign();
    assert.equal(await exchange(dto), 'owner@example.org');
    await assert.rejects(exchange({ ...dto, nonce: 'c'.repeat(43) }));
    token = await sign(false);
    await assert.rejects(exchange(dto));
    token = await sign(true, 'other');
    await assert.rejects(exchange(dto));
    console.log(
      'OIDC signature, nonce, verified email and audience checks passed',
    );
  } finally {
    mock.close();
  }
}
void test();
