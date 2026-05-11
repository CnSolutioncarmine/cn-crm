/**
 * Wake-on-LAN Handler — Magic packet sender (UDP broadcast porta 9)
 * Nessuna dipendenza esterna: usa dgram nativo.
 */
const dgram = require('dgram');

function normalizeMac(mac) {
  if (!mac || typeof mac !== 'string') throw new Error('MAC address required');
  const clean = mac.replace(/[^0-9a-fA-F]/g, '').toLowerCase();
  if (clean.length !== 12) throw new Error(`Invalid MAC address: ${mac}`);
  return clean;
}

function buildMagicPacket(mac) {
  const cleanMac = normalizeMac(mac);
  const macBuf = Buffer.from(cleanMac, 'hex');
  const packet = Buffer.alloc(6 + 16 * 6);
  packet.fill(0xff, 0, 6);
  for (let i = 0; i < 16; i++) {
    macBuf.copy(packet, 6 + i * 6);
  }
  return packet;
}

/**
 * Send WoL magic packet
 * @param {string} mac - MAC address (any format)
 * @param {object} options
 * @param {string} options.broadcastAddress - default '255.255.255.255'
 * @param {number} options.port - default 9 (also try 7)
 * @param {number} options.repeat - number of packets sent (default 3)
 */
async function sendMagicPacket(mac, options = {}) {
  const broadcast = options.broadcastAddress || '255.255.255.255';
  const port = options.port || 9;
  const repeat = options.repeat || 3;
  const packet = buildMagicPacket(mac);

  return new Promise((resolve, reject) => {
    const socket = dgram.createSocket('udp4');
    let sent = 0;
    let errors = 0;

    socket.on('error', (err) => {
      try { socket.close(); } catch {}
      reject(err);
    });

    socket.bind(0, () => {
      try {
        socket.setBroadcast(true);
      } catch (err) {
        socket.close();
        return reject(err);
      }

      const sendOne = (i) => {
        socket.send(packet, 0, packet.length, port, broadcast, (err) => {
          if (err) errors++;
          sent++;
          if (sent === repeat) {
            socket.close();
            resolve({
              mac: normalizeMac(mac),
              broadcast,
              port,
              packets_sent: sent,
              errors,
              timestamp: new Date().toISOString(),
            });
          } else {
            setTimeout(() => sendOne(i + 1), 100);
          }
        });
      };

      sendOne(0);
    });
  });
}

module.exports = { sendMagicPacket, buildMagicPacket, normalizeMac };
