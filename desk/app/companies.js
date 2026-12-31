/* Companies House, read with your own free key. It only holds public information. */
window.CH = (() => {
  const B = 'https://api.company-information.service.gov.uk', fail = c => Object.assign(new Error(c), {code:c});
  async function call(p, key) {
    let r; try { r = await fetch(B + p, {headers:{Authorization:'Basic ' + btoa(key + ':')}, signal:AbortSignal.timeout(3e4)}); } catch { throw fail('ch_blocked'); }
    if (r.status === 401 || r.status === 403) throw fail('ch_key'); if (r.status === 404) throw fail('ch_none'); if (r.status === 429) throw fail('ch_busy'); if (!r.ok) throw fail('ch_failed');
    return r.json();
  }
  const flat = n => String(n || '').toUpperCase().replace(/\bLIMITED\b/g, 'LTD').replace(/&/g, 'AND').replace(/[^A-Z0-9]/g, '');
  return {
    same:(a, b) => flat(a) === flat(b),
    get:(key, no) => { no = String(no).replace(/\s/g, '').toUpperCase(); return call('/company/' + encodeURIComponent(/^\d+$/.test(no) ? no.padStart(8, '0') : no), key); },
    /* A number is only used when exactly one live company has the same name */
    find:async (key, name) => { const m = ((await call('/search/companies?items_per_page=20&q=' + encodeURIComponent(name), key)).items || []).filter(x => flat(x.title) === flat(name) && x.company_status === 'active'); return m.length === 1 ? m[0].company_number : ''; }
  };
})();
