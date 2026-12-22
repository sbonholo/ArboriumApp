/* ShareKit: one small file every game uses to open the phone's own share sheet.
   Nothing is tracked, nothing is sent anywhere by the game, and sharing never gives a reward.
     ShareKit.init({title, url, lang})            once, at start. lang: () => 'en' | 'pt' | 'es'
     ShareKit.share({text, image, name})          from a tap. image: a canvas (optional). Returns
                                                  'shared' | 'closed' | 'copied' | 'saved' | 'busy' | 'failed'
     ShareKit.card({...})                         draws a 1080x1350 picture of a result (a canvas)
     ShareKit.offer({key, text, button, onShare}) a small pill that never stops play; once per key
   In the apps it uses the Capacitor Share and Filesystem plugins, on the web navigator.share. */
(function () {
  'use strict';
  var cfg = { title: document.title, url: '', lang: null };
  var busy = false, offered = {}, pill = null, pillT = 0;
  var T = {
    en: { copied: 'Link copied. Paste it to a friend!', saved: 'Picture saved. Send it to a friend!', failed: 'Could not open sharing here.', close: 'Close', get: 'Free on the App Store and Google Play' },
    pt: { copied: 'Link copiado. Cole para um amigo!', saved: 'Imagem salva. Mande para um amigo!', failed: 'Não deu para compartilhar aqui.', close: 'Fechar', get: 'Grátis na App Store e no Google Play' },
    es: { copied: 'Enlace copiado. ¡Pégalo a un amigo!', saved: 'Imagen guardada. ¡Mándala a un amigo!', failed: 'No se pudo compartir aquí.', close: 'Cerrar', get: 'Gratis en App Store y Google Play' }
  };
  function lang() {
    var l = ''; try { l = cfg.lang ? (typeof cfg.lang === 'function' ? cfg.lang() : cfg.lang) : navigator.language; } catch (e) {}
    l = String(l || 'en').slice(0, 2).toLowerCase(); return T[l] ? l : 'en';
  }
  function tr(k) { return T[lang()][k]; }
  function cap() { var C = window.Capacitor; return C && C.isNativePlatform && C.isNativePlatform() ? C.Plugins : null; }
  function closed(e) { return !!e && (e.name === 'AbortError' || /cancel|abort/i.test(String(e.message || e))); }
  function withUrl(text) { return text && cfg.url ? text + ' ' + cfg.url : text || cfg.url; }
  function say(msg) { if (cfg.toast) cfg.toast(msg); else show(msg, null, null, 3200); }

  async function open(o) {
    var text = withUrl(o.text), P = cap(), name = (o.name || 'share') + '.png';
    if (P && P.Share) {
      if (o.image && P.Filesystem) {
        var uri = null;
        try { uri = (await P.Filesystem.writeFile({ path: name, data: o.image.toDataURL('image/png').split(',')[1], directory: 'CACHE' })).uri; }
        catch (e) { uri = null; } /* no room for the picture: the words and the link still go */
        if (uri) { await P.Share.share({ title: cfg.title, text: text, files: [uri], dialogTitle: cfg.title }); return 'shared'; }
      }
      await P.Share.share(o.text ? { title: cfg.title, text: o.text, url: cfg.url, dialogTitle: cfg.title } : { title: cfg.title, url: cfg.url, dialogTitle: cfg.title });
      return 'shared';
    }
    var blob = null;
    if (o.image) blob = await new Promise(function (r) { o.image.toBlob(r, 'image/png'); });
    if (navigator.share) {
      if (blob) {
        var f = new File([blob], name, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text: text }); return 'shared'; }
      }
      await navigator.share({ title: cfg.title, text: o.text || cfg.title, url: cfg.url }); return 'shared';
    }
    if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); say(tr('copied')); return 'copied'; }
    if (blob) { var a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(u); }, 5000); say(tr('saved')); return 'saved'; }
    throw new Error('no way to share');
  }
  async function share(o) {
    if (busy) return 'busy'; /* a double tap opens one sheet, not two */
    busy = true;
    try { return await open(o || {}); }
    catch (e) { if (closed(e)) return 'closed'; try { console.warn('share', e); } catch (x) {} say(tr('failed')); return 'failed'; }
    finally { busy = false; }
  }

  /* ---- the picture ---- */
  function fit(g, text, font, size, max) { do { g.font = font.replace('$', size); if (g.measureText(text).width <= max) break; size -= 2; } while (size > 20); return size; }
  function wrap(g, text, max) { var out = [], line = ''; String(text).split(/\s+/).forEach(function (w) { var t = line ? line + ' ' + w : w; if (line && g.measureText(t).width > max) { out.push(line); line = w; } else line = t; }); if (line) out.push(line); return out; }
  /* o: bg [top, bottom], ink, accent, muted, family, draw(ctx, W, H) for the art, artH, title, big, line, foot */
  function card(o) {
    var W = 1080, H = 1350, c = document.createElement('canvas'), g, fam = o.family || 'system-ui,-apple-system,Roboto,sans-serif';
    c.width = W; c.height = H; g = c.getContext('2d');
    var bg = o.bg || ['#101a3a', '#0a1024'], gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, bg[0]); gr.addColorStop(1, bg[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (o.draw) { g.save(); try { o.draw(g, W, o.artH || 760); } catch (e) { try { console.warn('share art', e); } catch (x) {} } g.restore(); }
    var y = (o.artH || 760) + 20; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    if (o.title) { g.fillStyle = o.accent || '#ffc94a'; var s = fit(g, o.title, '900 $px ' + fam, 92, W - 120); y += s; g.fillText(o.title, W / 2, y); y += 24; }
    if (o.big) { g.fillStyle = o.ink || '#fff'; s = fit(g, o.big, '900 $px ' + fam, 132, W - 120); y += s * .95; g.fillText(o.big, W / 2, y); y += 26; }
    if (o.line) { g.fillStyle = o.muted || o.ink || '#dbe4ff'; g.font = '700 46px ' + fam; wrap(g, o.line, W - 160).slice(0, 2).forEach(function (l) { y += 56; g.fillText(l, W / 2, y); }); }
    g.fillStyle = o.muted || o.ink || '#dbe4ff'; g.font = '700 36px ' + fam; g.fillText(o.foot || tr('get'), W / 2, H - 56);
    return c;
  }

  /* ---- the pill: sits at the edge, never covers play for long, never asks twice for the same thing ---- */
  function hide() { clearTimeout(pillT); if (pill) { pill.remove(); pill = null; } }
  function show(text, button, onTap, ms) {
    hide();
    pill = document.createElement('div'); pill.className = 'sharekit-pill'; pill.setAttribute('role', 'status');
    pill.style.cssText = 'position:fixed;z-index:2147483000;left:50%;top:calc(10px + max(env(safe-area-inset-top,0px),var(--safe-area-inset-top,0px)));transform:translateX(-50%);display:flex;align-items:center;gap:10px;width:max-content;max-width:calc(100vw - 24px);box-sizing:border-box;padding:6px 6px 6px 16px;border-radius:999px;background:' + (cfg.pillBg || 'rgba(12,16,32,.94)') + ';color:' + (cfg.pillInk || '#fff') + ';font:700 15px/1.25 ' + (cfg.family || 'system-ui,-apple-system,Roboto,sans-serif') + ';box-shadow:0 4px 18px rgba(0,0,0,.35);pointer-events:auto';
    var s = document.createElement('span'); s.textContent = text; s.style.cssText = 'padding:8px 0;min-width:0'; pill.appendChild(s);
    if (button) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'sharekit-go'; b.textContent = button;
      b.style.cssText = 'flex:none;min-height:44px;min-width:44px;padding:0 16px;border:0;border-radius:999px;background:' + (cfg.accent || '#ffc94a') + ';color:' + (cfg.accentInk || '#1a1200') + ';font-weight:800;font-size:15px;line-height:1;font-family:inherit;cursor:pointer';
      b.addEventListener('click', function (e) { e.stopPropagation(); hide(); onTap(); }); pill.appendChild(b);
      var x = document.createElement('button'); x.type = 'button'; x.className = 'sharekit-x'; x.setAttribute('aria-label', tr('close')); x.textContent = '\u00d7';
      x.style.cssText = 'flex:none;width:44px;height:44px;border:0;border-radius:50%;background:transparent;color:inherit;font:700 24px/1 system-ui,sans-serif;cursor:pointer';
      x.addEventListener('click', function (e) { e.stopPropagation(); hide(); }); pill.appendChild(x);
    } else pill.style.paddingRight = '16px';
    ['pointerdown', 'touchstart', 'mousedown'].forEach(function (t) { pill.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
    document.body.appendChild(pill); pillT = setTimeout(hide, ms || 7000);
  }
  function offer(o) {
    if (busy || !o || offered[o.key]) return false;
    offered[o.key] = 1; show(o.text, o.button, o.onShare, o.ms); return true;
  }
  /* the usual share mark, drawn as SVG so it takes the button's color */
  var ICON = '<svg class="sharekit-ic" viewBox="0 0 24 24" width="1.1em" height="1.1em" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-.18em;flex:none"><path d="M12 15V3M7.5 7L12 2.8 16.5 7M5 12v7.5a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5V12"/></svg>';
  window.ShareKit = { init: function (o) { for (var k in o) cfg[k] = o[k]; return this; }, share: share, card: card, offer: offer, hide: hide, ICON: ICON, get busy() { return busy; }, get url() { return cfg.url; }, foot: function () { return tr('get'); } };
})();
