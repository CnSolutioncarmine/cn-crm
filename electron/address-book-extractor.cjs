/**
 * Address Book Extractor — v4.6.0 (Sprint 3 / Group B.1)
 *
 * Estrae rubriche scan-to-email/SMB/FTP da stampanti multifunzione tramite:
 *   1) SNMP enterprise OIDs specifici per brand (quando disponibili)
 *   2) HTTP scraping delle admin pages (Brother, HP, Epson, Konica, Xerox,
 *      Ricoh, Sharp, Kyocera, Canon)
 *
 * Output normalizzato per l'inserimento in `printer_address_books`:
 *   { entries: [{ name, type: 'email'|'smb'|'ftp', destination, extra }],
 *     source: 'http_scrape' | 'snmp_enterprise',
 *     brand, model }
 */

const snmp = require('net-snmp');
const fetch = require('node-fetch');

class AddressBookExtractor {
  constructor(service) {
    this.service = service;
  }

  /**
   * @param {Object} params
   * @param {string} params.ip       — IP del device
   * @param {string} [params.brand]  — brand normalizzato (lower-case)
   * @param {string} [params.model]
   * @param {string} [params.community='public']
   * @param {string} [params.username] — admin user (se richiesto)
   * @param {string} [params.password]
   */
  async extract(params = {}) {
    const { ip, brand = '', community = 'public', username, password } = params;
    if (!ip) throw new Error('ip required');

    const brandLower = brand.toLowerCase();
    const result = {
      ip,
      brand: brandLower || 'generic',
      model: params.model || null,
      extracted_at: new Date().toISOString(),
      entries: [],
      sources: [],
      errors: [],
    };

    // 1) Tentativo HTTP scraping per brand
    try {
      const httpEntries = await this._scrapeBrand(ip, brandLower, { username, password });
      if (httpEntries && httpEntries.length > 0) {
        result.entries.push(...httpEntries);
        result.sources.push('http_scrape');
      }
    } catch (e) {
      result.errors.push({ source: 'http_scrape', message: e.message });
    }

    // 2) SNMP enterprise (best-effort)
    try {
      const snmpEntries = await this._snmpEnterprise(ip, community, brandLower);
      if (snmpEntries && snmpEntries.length > 0) {
        result.entries.push(...snmpEntries);
        result.sources.push('snmp_enterprise');
      }
    } catch (e) {
      result.errors.push({ source: 'snmp_enterprise', message: e.message });
    }

    // Dedup by (type, destination)
    const seen = new Set();
    result.entries = result.entries.filter((e) => {
      const k = `${e.type}|${(e.destination || '').toLowerCase()}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });

    return result;
  }

  // =========================================================================
  // HTTP scraping per brand
  // =========================================================================

  async _scrapeBrand(ip, brand, creds) {
    if (brand.includes('brother')) return this._scrapeBrother(ip, creds);
    if (brand.includes('hp') || brand.includes('hewlett')) return this._scrapeHP(ip, creds);
    if (brand.includes('epson')) return this._scrapeEpson(ip, creds);
    if (brand.includes('konica') || brand.includes('minolta') || brand.includes('develop'))
      return this._scrapeKonica(ip, creds);
    if (brand.includes('xerox')) return this._scrapeXerox(ip, creds);
    if (brand.includes('ricoh') || brand.includes('lanier') || brand.includes('savin'))
      return this._scrapeRicoh(ip, creds);
    if (brand.includes('sharp') || brand.includes('toshiba')) return this._scrapeSharp(ip, creds);
    if (brand.includes('kyocera')) return this._scrapeKyocera(ip, creds);
    if (brand.includes('canon')) return this._scrapeCanon(ip, creds);
    return [];
  }

  /** Generic helper: GET con timeout + auth basic opzionale */
  async _httpGet(url, creds) {
    const headers = {};
    if (creds && creds.username && creds.password) {
      headers.Authorization =
        'Basic ' + Buffer.from(`${creds.username}:${creds.password}`).toString('base64');
    }
    const res = await fetch(url, {
      headers,
      timeout: 8000,
      // Accept self-signed certs from printers
      agent: url.startsWith('https')
        ? new (require('https').Agent)({ rejectUnauthorized: false })
        : undefined,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.text();
  }

  // ---- Brother: /general/address.html ----
  async _scrapeBrother(ip, creds) {
    const html = await this._httpGet(`http://${ip}/general/address.html`, creds);
    return this._parseGenericTableHtml(html, 'brother');
  }

  // ---- HP: /hp/device/AddressBook ----
  async _scrapeHP(ip, creds) {
    const url = `http://${ip}/hp/device/AddressBook/Manage`;
    const html = await this._httpGet(url, creds);
    return this._parseGenericTableHtml(html, 'hp');
  }

  // ---- Epson: /PRESENTATION/ADVANCED/EMAIL/TOP ----
  async _scrapeEpson(ip, creds) {
    const html = await this._httpGet(
      `http://${ip}/PRESENTATION/ADVANCED/CONTACTS/TOP`,
      creds,
    );
    return this._parseGenericTableHtml(html, 'epson');
  }

  // ---- Konica: /wcd/dest_list.xml ----
  async _scrapeKonica(ip, creds) {
    const xml = await this._httpGet(`http://${ip}/wcd/dest_list.xml`, creds);
    return this._parseKonicaXml(xml);
  }

  // ---- Xerox: /properties/address-book ----
  async _scrapeXerox(ip, creds) {
    const html = await this._httpGet(`http://${ip}/properties/addressbook`, creds);
    return this._parseGenericTableHtml(html, 'xerox');
  }

  // ---- Ricoh: /web/entry/en/address/adrsSearch.cgi ----
  async _scrapeRicoh(ip, creds) {
    const html = await this._httpGet(
      `http://${ip}/web/entry/en/address/adrsList.cgi`,
      creds,
    );
    return this._parseGenericTableHtml(html, 'ricoh');
  }

  // ---- Sharp: /address_book.html ----
  async _scrapeSharp(ip, creds) {
    const html = await this._httpGet(`http://${ip}/address_book.html`, creds);
    return this._parseGenericTableHtml(html, 'sharp');
  }

  // ---- Kyocera: /js/jsgen_addrlist.htm ----
  async _scrapeKyocera(ip, creds) {
    const html = await this._httpGet(`http://${ip}/js/jsgen_addrlist.htm`, creds);
    return this._parseGenericTableHtml(html, 'kyocera');
  }

  // ---- Canon: /addrbook.html ----
  async _scrapeCanon(ip, creds) {
    const html = await this._httpGet(`http://${ip}/addrbook.html`, creds);
    return this._parseGenericTableHtml(html, 'canon');
  }

  // =========================================================================
  // Parser generico table HTML — molto best-effort, regex su <tr>/<td>
  // =========================================================================
  _parseGenericTableHtml(html, brandTag) {
    const out = [];
    if (!html || typeof html !== 'string') return out;
    // Estrai email
    const emailRe = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    const emails = html.match(emailRe) || [];
    for (const e of emails) {
      out.push({
        name: null,
        type: 'email',
        destination: e,
        extra: { brand_tag: brandTag },
      });
    }
    // SMB paths \\server\share
    const smbRe = /\\\\[^\s"<>]+/g;
    const smb = html.match(smbRe) || [];
    for (const s of smb) {
      out.push({
        name: null,
        type: 'smb',
        destination: s,
        extra: { brand_tag: brandTag },
      });
    }
    // FTP urls
    const ftpRe = /ftp:\/\/[^\s"<>]+/gi;
    const ftps = html.match(ftpRe) || [];
    for (const f of ftps) {
      out.push({
        name: null,
        type: 'ftp',
        destination: f,
        extra: { brand_tag: brandTag },
      });
    }
    return out;
  }

  _parseKonicaXml(xml) {
    const out = [];
    if (!xml) return out;
    const items = xml.split('<Destination').slice(1);
    for (const it of items) {
      const nameM = it.match(/<Name[^>]*>([^<]+)<\/Name>/);
      const emailM = it.match(/<EmailAddress[^>]*>([^<]+)<\/EmailAddress>/);
      const smbM = it.match(/<SMBPath[^>]*>([^<]+)<\/SMBPath>/);
      const ftpM = it.match(/<FtpPath[^>]*>([^<]+)<\/FtpPath>/);
      const name = nameM ? nameM[1] : null;
      if (emailM) out.push({ name, type: 'email', destination: emailM[1], extra: {} });
      if (smbM) out.push({ name, type: 'smb', destination: smbM[1], extra: {} });
      if (ftpM) out.push({ name, type: 'ftp', destination: ftpM[1], extra: {} });
    }
    return out;
  }

  // =========================================================================
  // SNMP enterprise (placeholder — molti brand non espongono rubriche via SNMP
  // pubblico; lasciamo l'hook pronto per estensioni future)
  // =========================================================================
  async _snmpEnterprise(ip, community, brand) {
    // Per ora restituiamo array vuoto. In futuro: walk su OID specifici brand.
    return [];
  }
}

module.exports = { AddressBookExtractor };
