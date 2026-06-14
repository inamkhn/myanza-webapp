export function getRequestMeta(req: any) {
    const userAgent = req.get?.('user-agent') || req.headers['user-agent'] || null;
    const ip =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0] ||
      req.headers['x-real-ip'] ||
      req.socket?.remoteAddress ||
      null;
      const kycSession = req.cookies?.['kyc_session'];
      const deviceId = req.cookies?.['_host-did'];
      const sessionId = req.cookies?.['_host_id'];
    return { userAgent, ip, kycSession, deviceId, sessionId };
  }
  