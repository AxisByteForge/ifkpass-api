import jwt from 'jsonwebtoken';
import { left, right } from '@/shared/types/either';
import type { Either } from '@/shared/types/either';
import type { Failure } from '@/shared/types/failure.type';

interface JwtPayload {
  id: string;
  email: string;
  [key: string]: any;
}

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

const getPrivateKey = (): string => {
  const privateKeyBase64 = process.env.JWT_PRIVATE_KEY ?? '';

  return Buffer.from(privateKeyBase64, 'base64').toString('utf-8');
};

const getPublicKey = (): string => {
  const publicKeyBase64 = process.env.JWT_PUBLIC_KEY ?? '';

  return Buffer.from(publicKeyBase64, 'base64').toString('utf-8');
};

const generateAccessToken = (payload: JwtPayload): string => {
  const privateKey = getPrivateKey();
  return jwt.sign(payload, privateKey, {
    algorithm: 'RS256',
    expiresIn: process.env.JWT_EXPIRATION as any
  });
};

const generateRefreshToken = (payload: JwtPayload): string => {
  const privateKey = getPrivateKey();
  return jwt.sign(payload, privateKey, {
    algorithm: 'RS256',
    expiresIn: process.env.JWT_REFRESH_TOKEN_EXPIRATION as any
  });
};

const generateTokenPair = (payload: JwtPayload): TokenPair => {
  return {
    accessToken: generateAccessToken(payload),
    refreshToken: generateRefreshToken(payload)
  };
};

const verifyToken = (token: string): Either<Failure, JwtPayload> => {
  try {
    const publicKey = getPublicKey();
    const tokenPrefix = process.env.TOKEN_PREFIX as string;

    // trim: TOKEN_PREFIX pode vir com ou sem espaço ("Bearer" / "Bearer ")
    const splitToken = (
      (tokenPrefix && token.split(tokenPrefix)[1]) ||
      token
    ).trim();

    const decoded = jwt.verify(splitToken, publicKey, {
      algorithms: ['RS256']
    });
    return right(decoded as JwtPayload);
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      return left({
        reason: 'Token expired',
        statusCode: 401
      });
    }
    if (error instanceof jwt.JsonWebTokenError) {
      return left({
        reason: 'Invalid token',
        statusCode: 401
      });
    }
    return left({
      reason: 'Token verification failed',
      statusCode: 401
    });
  }
};

const decodeToken = (token: string): JwtPayload | null => {
  const decoded = jwt.decode(token);
  return decoded as JwtPayload | null;
};

export {
  generateAccessToken,
  generateRefreshToken,
  generateTokenPair,
  verifyToken,
  decodeToken
};
