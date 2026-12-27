// Only the manual LAN launcher opts into displaying private IPv4 links.
// Request headers never determine the suggested machine or port.
import {networkInterfaces} from 'node:os';

export function addresses(port,interfaces=networkInterfaces()){
  const ips=Object.values(interfaces).flat().filter(n=>n.family==='IPv4'&&!n.internal)
    .map(n=>n.address).filter(ip=>/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip))
    .sort((a,b)=>Number(b.startsWith('192.168.'))-Number(a.startsWith('192.168.')));
  return [...new Set(ips)].map(ip=>'http://'+ip+':'+port);
}
export function shareWithLocalBrowser(req){
  return req.socket.remoteAddress==='127.0.0.1'&&
    /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host||'')&&
    req.headers['sec-fetch-site']==='same-origin';
}
