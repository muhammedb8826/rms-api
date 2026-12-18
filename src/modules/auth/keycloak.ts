import {
  UnauthorizedException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { IsString, Matches, MaxLength } from 'class-validator';
export class CodeDto {
  @IsString() @MaxLength(2048) code: string;
  @Matches(/^[A-Za-z0-9_-]{43,128}$/) verifier: string;
  @Matches(/^[A-Za-z0-9_-]{32,128}$/) nonce: string;
}
export function identity() {
  const issuer =
    process.env.KEYCLOAK_ISSUER || 'http://127.0.0.1:8180/realms/qenenia-rms';
  const clientId = process.env.KEYCLOAK_CLIENT_ID || 'rms-web';
  const redirectUri =
    (process.env.RMS_WEB_ORIGIN || 'http://localhost:3000') + '/login';
  if (
    process.env.NODE_ENV === 'production' &&
    (!issuer.startsWith('https://') || !redirectUri.startsWith('https://'))
  )
    throw new ServiceUnavailableException(
      'Configure HTTPS identity and web origins',
    );
  return { issuer, clientId, redirectUri };
}
let keys: ReturnType<typeof createRemoteJWKSet> | undefined;
export async function exchange(dto: CodeDto) {
  const { issuer, clientId, redirectUri } = identity();
  const base = issuer + '/protocol/openid-connect';
  try {
    const response = await fetch(base + '/token', {
      method: 'POST',
      signal: AbortSignal.timeout(8000),
      redirect: 'error',
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: clientId,
        redirect_uri: redirectUri,
        code: dto.code,
        code_verifier: dto.verifier,
      }),
    });
    if (!response.ok)
      throw new UnauthorizedException('Sign in again with Keycloak');
    const { id_token } = await response.json();
    keys ??= createRemoteJWKSet(new URL(base + '/certs'));
    const { payload } = await jwtVerify(id_token, keys, {
      issuer,
      audience: clientId,
      algorithms: ['RS256'],
      requiredClaims: ['exp', 'sub', 'iat'],
    });
    if (
      payload.nonce !== dto.nonce ||
      payload.email_verified !== true ||
      typeof payload.email !== 'string' ||
      (payload.azp && payload.azp !== clientId)
    )
      throw new UnauthorizedException('Verified Keycloak email required');
    return payload.email.trim().toLowerCase();
  } catch (e) {
    if (e instanceof UnauthorizedException) throw e;
    if (e instanceof TypeError || e.name === 'TimeoutError')
      throw new ServiceUnavailableException('Keycloak unavailable');
    throw new UnauthorizedException('Invalid Keycloak response');
  }
}
