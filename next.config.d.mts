export interface SecurityHeader {
  key: string;
  value: string;
}

export function buildSecurityHeaders(isProduction?: boolean): SecurityHeader[];
