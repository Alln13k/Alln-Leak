import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { isIP } from "node:net";
import { https } from "./settings.js";
// Uniquement IPv4 publique, adresse épinglée et aucune redirection.
export function external(ip) {
  if (isIP(ip) !== 4) return false;
  const [a, b] = ip.split(".").map(Number);
  return (
    ![0, 10, 127].includes(a) &&
    a < 224 &&
    !(a === 169 && b === 254) &&
    !(a === 172 && b >= 16 && b <= 31) &&
    !(a === 192 && [0, 168, 88].includes(b)) &&
    !(a === 100 && b >= 64 && b <= 127) &&
    !(a === 198 && [18, 19, 51].includes(b)) &&
    !(a === 203 && b === 0)
  );
}
export async function dead(value) {
  const url = new URL(https(value));
  if (url.port) return false;
  const { address } = await lookup(url.hostname, { family: 4 });
  if (!external(address)) return false;
  return new Promise((resolve, reject) => {
    const req = request(
      url,
      {
        method: "HEAD",
        agent: false,
        family: 4,
        lookup: (_host, _opts, cb) => cb(null, address, 4),
        signal: AbortSignal.timeout(5000),
      },
      (res) => {
        res.resume();
        resolve([404, 410].includes(res.statusCode));
      },
    );
    req.on("error", reject);
    req.end();
  });
}
