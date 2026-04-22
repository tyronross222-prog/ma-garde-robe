import React, { useState, useEffect, useRef, useMemo, useCallback, memo } from 'react';
import {
  Plus, X, Calendar, Shirt, Sparkles, Trash2, ChevronLeft, ChevronRight, ChevronRight as CR,
  Archive, Wand2, Download, Camera, Image as ImageIcon, Check, Search, Shuffle,
  BarChart3, Layers, Droplets, EyeOff, Eye, Upload, DownloadCloud, Star,
  Cloud, Sun, CloudRain, Snowflake, Settings, AlertCircle, Edit3,
  Heart, MoreHorizontal, Home
} from 'lucide-react';

// ============================================================================
// HAPTICS
// ============================================================================
const haptic = (type = 'light') => {
  try {
    if (window.navigator.vibrate) {
      const p = { light: 8, medium: 15, heavy: 25, success: [8, 40, 8], error: [20, 50, 20] };
      window.navigator.vibrate(p[type] || 8);
    }
  } catch {}
};

// ============================================================================
// STOCKAGE
// ============================================================================
let dbPromise = null;
const openDB = () => {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    try {
      const req = indexedDB.open('garde-robe-db', 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('data')) db.createObjectStore('data');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    } catch (e) { reject(e); }
  });
  return dbPromise;
};

const dbGet = async (key) => {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const req = db.transaction('data', 'readonly').objectStore('data').get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
  } catch {
    try { const v = localStorage.getItem(`gr_${key}`); return v ? JSON.parse(v) : null; } catch { return null; }
  }
};

const dbSet = async (key, value) => {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('data', 'readwrite');
      tx.objectStore('data').put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try { localStorage.setItem(`gr_${key}`, JSON.stringify(value)); } catch {}
  }
};

// ============================================================================
// IMAGE
// ============================================================================
const compressImage = (file, maxDim = 1200, quality = 0.82) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width > height && width > maxDim) { height = height * maxDim / width; width = maxDim; }
      else if (height > maxDim) { width = width * maxDim / height; height = maxDim; }
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => reject(new Error('Image invalide'));
    img.src = e.target.result;
  };
  reader.onerror = () => reject(new Error('Lecture impossible'));
  reader.readAsDataURL(file);
});

const detectDominantColor = (imageSrc) => new Promise((resolve) => {
  const img = new Image();
  img.onload = () => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 40; canvas.height = 40;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, 40, 40);
      const data = ctx.getImageData(0, 0, 40, 40).data;
      let r = 0, g = 0, b = 0, c = 0;
      for (let i = 0; i < data.length; i += 4) {
        const br = (data[i] + data[i+1] + data[i+2]) / 3;
        if (br < 25 || br > 235) continue;
        r += data[i]; g += data[i+1]; b += data[i+2]; c++;
      }
      if (!c) return resolve('gris');
      r /= c; g /= c; b /= c;
      const pal = { noir:[30,30,30], blanc:[240,240,240], gris:[130,130,130], beige:[212,197,169], marron:[139,90,60], bleu:[74,158,255], rouge:[220,60,80], vert:[80,180,120], jaune:[240,200,80], rose:[230,140,180], violet:[150,120,200] };
      let best = 'gris', min = Infinity;
      for (const [n, [pr,pg,pb]] of Object.entries(pal)) {
        const d = Math.sqrt((r-pr)**2 + (g-pg)**2 + (b-pb)**2);
        if (d < min) { min = d; best = n; }
      }
      resolve(best);
    } catch { resolve('gris'); }
  };
  img.onerror = () => resolve('gris');
  img.src = imageSrc;
});

// ============================================================================
// CONSTANTES (couleurs iOS)
// ============================================================================
const CATEGORIES = ['hauts', 'bas', 'robes', 'vestes', 'chaussures', 'accessoires'];
const COULEURS = ['noir', 'blanc', 'gris', 'beige', 'marron', 'bleu', 'rouge', 'vert', 'jaune', 'rose', 'violet', 'multicolore'];
const SAISONS = ['toute saison', 'printemps', 'été', 'automne', 'hiver'];
const OCCASIONS = ['décontracté', 'travail', 'soirée', 'sport', 'cérémonie'];
const METEOS = ['froid', 'doux', 'chaud', 'pluvieux'];

// Couleurs iOS system
const iOS = {
  bg: '#000000',
  surface: '#1C1C1E',
  surface2: '#2C2C2E',
  surface3: '#3A3A3C',
  separator: '#38383A',
  text: '#FFFFFF',
  textSecondary: '#EBEBF599',
  textTertiary: '#EBEBF54D',
  blue: '#0A84FF',
  green: '#30D158',
  red: '#FF453A',
  orange: '#FF9F0A',
  yellow: '#FFD60A',
  pink: '#FF375F',
  purple: '#BF5AF2',
  teal: '#40C8E0',
  indigo: '#5E5CE6'
};

const COLOR_HEX = {
  noir: '#1C1C1E', blanc: '#F2F2F7', gris: '#8E8E93', beige: '#D4C5A9',
  marron: '#8B5A3C', bleu: iOS.blue, rouge: iOS.red, vert: iOS.green,
  jaune: iOS.yellow, rose: iOS.pink, violet: iOS.purple, multicolore: iOS.pink
};
const getColorHex = (c) => COLOR_HEX[c] || iOS.textSecondary;

// Couleur d'accent par section (style Apple Watch)
const SECTION_COLORS = {
  accueil: iOS.teal,
  garderobe: iOS.blue,
  recommandations: iOS.purple,
  tenues: iOS.pink,
  calendrier: iOS.orange,
  stats: iOS.green
};

const METEO_ICONS = { froid: Snowflake, doux: Cloud, chaud: Sun, pluvieux: CloudRain };

const formatDateKey = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

// ============================================================================
// RECOMMANDATION
// ============================================================================
const recommanderTenue = (items, occasion, meteo) => {
  const dispos = items.filter(i => !i.auSale);
  if (dispos.length < 2) return { error: 'Pas assez de pièces disponibles' };

  const saisonsOk = {
    froid: ['toute saison', 'automne', 'hiver'],
    doux: ['toute saison', 'printemps', 'automne'],
    chaud: ['toute saison', 'été', 'printemps'],
    pluvieux: ['toute saison', 'automne', 'hiver']
  }[meteo] || ['toute saison'];

  const filtres = dispos.filter(i => saisonsOk.includes(i.saison));
  const pool = filtres.length >= 2 ? filtres : dispos;

  const keywords = {
    travail: ['chemise', 'blazer', 'costume', 'pantalon', 'tailleur'],
    soirée: ['robe', 'soie', 'velours', 'noir'],
    sport: ['jogging', 'sport', 'baskets', 'legging', 'sweat'],
    cérémonie: ['costume', 'robe', 'tailleur', 'escarpins'],
    décontracté: ['jean', 't-shirt', 'pull', 'sweat']
  }[occasion] || [];

  const scored = pool.map(i => {
    const lower = (i.nom + ' ' + (i.notes || '')).toLowerCase();
    const kw = keywords.reduce((s, k) => s + (lower.includes(k) ? 1 : 0), 0);
    const freshness = Math.max(0, 3 - (i.portCount || 0)) * 0.3;
    const fav = i.favori ? 0.4 : 0;
    return { ...i, _score: kw + freshness + fav + Math.random() * 0.8 };
  });

  const byCat = {};
  scored.forEach(i => { (byCat[i.categorie] ||= []).push(i); });
  Object.keys(byCat).forEach(c => byCat[c].sort((a, b) => b._score - a._score));

  const pieces = [];
  if (byCat.robes?.length && Math.random() > 0.5) {
    pieces.push(byCat.robes[0]);
  } else {
    if (byCat.hauts?.[0]) pieces.push(byCat.hauts[0]);
    if (byCat.bas?.[0]) pieces.push(byCat.bas[0]);
  }
  if ((meteo === 'froid' || meteo === 'pluvieux') && byCat.vestes?.[0]) pieces.push(byCat.vestes[0]);
  else if (occasion === 'travail' && byCat.vestes?.[0] && Math.random() > 0.4) pieces.push(byCat.vestes[0]);
  if (byCat.chaussures?.[0]) pieces.push(byCat.chaussures[0]);
  if (byCat.accessoires?.[0] && Math.random() > 0.4) pieces.push(byCat.accessoires[0]);

  if (pieces.length < 2) {
    pieces.length = 0;
    scored.sort((a,b) => b._score - a._score).slice(0, 3).forEach(p => pieces.push(p));
  }

  const titres = { travail:'Mode Professionnel', soirée:'Tenue de Soirée', sport:'Mode Sport', cérémonie:'Occasion Spéciale', décontracté:'Style Décontracté' };
  const conseils = {
    froid: 'Superpose les couches pour sculpter ta silhouette.',
    doux: 'Mixe les textures pour créer du relief.',
    chaud: 'Privilégie les matières légères.',
    pluvieux: 'Une pièce imperméable reste ton alliée.'
  };

  return { titre: titres[occasion] || 'Ta Tenue', piecesData: pieces, conseil: conseils[meteo] };
};

// ============================================================================
// COMPOSANTS UI
// ============================================================================

// Vignette
const Vignette = memo(({ item, size = 'md', onClick, blur = false, className = '' }) => {
  const sizeMap = { xs: 32, sm: 44, md: 60, lg: 80, xl: 120 };
  const px = sizeMap[size];
  const img = item.images?.[0] || item.image;
  const radius = size === 'xs' ? 8 : size === 'sm' ? 10 : 12;
  if (img) {
    return (
      <div onClick={onClick}
        className={`overflow-hidden flex-shrink-0 ${onClick ? 'active:opacity-70 transition-opacity' : ''} ${className}`}
        style={{width: px, height: px, borderRadius: radius, background: iOS.surface2}}>
        <img src={img} alt="" loading="lazy" className={`w-full h-full object-cover ${blur ? 'blur-2xl' : ''}`} />
      </div>
    );
  }
  return (
    <div onClick={onClick}
      className={`flex items-center justify-center flex-shrink-0 ${onClick ? 'active:opacity-70 transition-opacity' : ''} ${className}`}
      style={{
        width: px, height: px, borderRadius: radius,
        background: `linear-gradient(135deg, ${getColorHex(item.couleur)}, ${getColorHex(item.couleur)}88)`
      }}>
      <Shirt size={px * 0.42} className="text-white/90" strokeWidth={1.5} />
    </div>
  );
});

// TouchButton (44pt minimum)
const TouchButton = memo(({ children, onClick, className = '', disabled, haptic: hapticType = 'light', ariaLabel, style }) => (
  <button
    onClick={(e) => { if (!disabled) { haptic(hapticType); onClick?.(e); } }}
    disabled={disabled}
    aria-label={ariaLabel}
    style={style}
    className={`min-w-[44px] min-h-[44px] flex items-center justify-center active:opacity-60 transition-opacity disabled:opacity-40 ${className}`}>
    {children}
  </button>
));

// Modal avec animation iOS
const Modal = memo(({ open, onClose, title, subtitle, children, accent = iOS.blue }) => {
  useEffect(() => {
    if (!open) return;
    const scrollY = window.scrollY;
    document.body.style.position = 'fixed';
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = '100%';
    return () => {
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.width = '';
      window.scrollTo(0, scrollY);
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/70" style={{animation: 'fadeIn 0.25s'}}></div>
      <div
        onClick={e => e.stopPropagation()}
        className="relative w-full sm:max-w-md max-h-[90vh] overflow-hidden rounded-t-[24px] sm:rounded-[20px] flex flex-col"
        style={{
          background: iOS.surface,
          animation: 'slideUp 0.35s cubic-bezier(0.32, 0.72, 0, 1)',
          paddingBottom: 'env(safe-area-inset-bottom)'
        }}>
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
          <div className="w-9 h-[5px] rounded-full" style={{background: iOS.surface3}}></div>
        </div>
        {(title || subtitle) && (
          <div className="px-5 py-3.5 flex justify-between items-center flex-shrink-0" style={{borderBottom: `0.5px solid ${iOS.separator}`}}>
            <div className="flex-1 min-w-0">
              {subtitle && <div className="text-[11px] font-semibold uppercase tracking-wide mb-0.5" style={{color: accent}}>{subtitle}</div>}
              {title && <h2 className="text-[17px] font-bold truncate" style={{color: iOS.text}}>{title}</h2>}
            </div>
            <TouchButton onClick={onClose} className="w-8 h-8 rounded-full flex-shrink-0 ml-3" style={{background: iOS.surface3}} ariaLabel="Fermer">
              <X size={16} style={{color: iOS.textSecondary}} />
            </TouchButton>
          </div>
        )}
        <div className="overflow-y-auto flex-1 overscroll-contain" style={{WebkitOverflowScrolling: 'touch'}}>
          {children}
        </div>
      </div>
    </div>
  );
});

// Action sheet iOS
const ActionSheet = memo(({ open, actions, onCancel, title, message }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center p-2" onClick={onCancel}>
      <div className="absolute inset-0 bg-black/40" style={{animation: 'fadeIn 0.2s'}}></div>
      <div className="relative w-full max-w-md space-y-2" style={{animation: 'slideUp 0.3s cubic-bezier(0.32, 0.72, 0, 1)', paddingBottom: 'env(safe-area-inset-bottom)'}}>
        <div className="rounded-[14px] overflow-hidden backdrop-blur-2xl" style={{background: 'rgba(44,44,46,0.85)'}} onClick={e => e.stopPropagation()}>
          {(title || message) && (
            <div className="px-4 py-3 text-center" style={{borderBottom: `0.5px solid ${iOS.separator}`}}>
              {title && <div className="text-[13px] font-semibold" style={{color: iOS.textSecondary}}>{title}</div>}
              {message && <div className="text-[13px] mt-1" style={{color: iOS.textTertiary}}>{message}</div>}
            </div>
          )}
          {actions.map((a, i) => (
            <button key={i} onClick={() => { haptic('light'); a.onClick?.(); }}
              className="w-full py-[15px] px-4 text-[17px] active:bg-white/10 transition-colors flex items-center justify-center gap-2"
              style={{
                color: a.destructive ? iOS.red : iOS.blue,
                fontWeight: a.bold ? 600 : 400,
                borderTop: i > 0 ? `0.5px solid ${iOS.separator}` : 'none'
              }}>
              {a.icon && <a.icon size={18} />}
              {a.label}
            </button>
          ))}
        </div>
        <div className="rounded-[14px] overflow-hidden backdrop-blur-2xl" style={{background: 'rgba(44,44,46,0.95)'}} onClick={e => e.stopPropagation()}>
          <button onClick={onCancel}
            className="w-full py-[15px] px-4 text-[17px] font-semibold active:bg-white/10 transition-colors"
            style={{color: iOS.blue}}>
            Annuler
          </button>
        </div>
      </div>
    </div>
  );
});

// Alert iOS (remplace confirm)
const Alert = memo(({ open, title, message, confirmLabel = 'OK', cancelLabel = 'Annuler', destructive, onConfirm, onCancel }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-6" onClick={onCancel}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" style={{animation: 'fadeIn 0.2s'}}></div>
      <div onClick={e => e.stopPropagation()}
        className="relative w-[270px] rounded-[14px] overflow-hidden backdrop-blur-2xl"
        style={{background: 'rgba(44,44,46,0.92)', animation: 'zoomIn 0.2s cubic-bezier(0.32, 0.72, 0, 1)'}}>
        <div className="px-4 pt-5 pb-4 text-center">
          <div className="text-[17px] font-semibold mb-1" style={{color: iOS.text}}>{title}</div>
          {message && <div className="text-[13px]" style={{color: iOS.textSecondary}}>{message}</div>}
        </div>
        <div className="flex" style={{borderTop: `0.5px solid ${iOS.separator}`}}>
          {onCancel && (
            <button onClick={() => { haptic('light'); onCancel(); }}
              className="flex-1 py-[11px] text-[17px] active:bg-white/10 transition-colors"
              style={{color: iOS.blue, borderRight: `0.5px solid ${iOS.separator}`}}>
              {cancelLabel}
            </button>
          )}
          <button onClick={() => { haptic(destructive ? 'error' : 'medium'); onConfirm(); }}
            className="flex-1 py-[11px] text-[17px] font-semibold active:bg-white/10 transition-colors"
            style={{color: destructive ? iOS.red : iOS.blue}}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
});

// Prompt iOS
const Prompt = memo(({ open, title, message, placeholder, defaultValue = '', onSubmit, onCancel }) => {
  const [value, setValue] = useState(defaultValue);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setValue(defaultValue);
      setTimeout(() => inputRef.current?.focus(), 300);
    }
  }, [open, defaultValue]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-6" onClick={onCancel}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm"></div>
      <div onClick={e => e.stopPropagation()}
        className="relative w-[270px] rounded-[14px] overflow-hidden backdrop-blur-2xl"
        style={{background: 'rgba(44,44,46,0.92)', animation: 'zoomIn 0.2s cubic-bezier(0.32, 0.72, 0, 1)'}}>
        <div className="px-4 pt-5 pb-4">
          <div className="text-[17px] font-semibold mb-1 text-center" style={{color: iOS.text}}>{title}</div>
          {message && <div className="text-[13px] mb-3 text-center" style={{color: iOS.textSecondary}}>{message}</div>}
          <input
            ref={inputRef} type="text" value={value}
            onChange={e => setValue(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && value.trim()) onSubmit(value.trim()); }}
            placeholder={placeholder}
            className="w-full px-2.5 py-1.5 rounded-md text-[13px] mt-2 focus:outline-none"
            style={{background: iOS.bg, color: iOS.text, border: `0.5px solid ${iOS.separator}`, fontSize: '16px'}}
          />
        </div>
        <div className="flex" style={{borderTop: `0.5px solid ${iOS.separator}`}}>
          <button onClick={onCancel}
            className="flex-1 py-[11px] text-[17px] active:bg-white/10 transition-colors"
            style={{color: iOS.blue, borderRight: `0.5px solid ${iOS.separator}`}}>
            Annuler
          </button>
          <button onClick={() => value.trim() && onSubmit(value.trim())}
            disabled={!value.trim()}
            className="flex-1 py-[11px] text-[17px] font-semibold active:bg-white/10 transition-colors disabled:opacity-40"
            style={{color: iOS.blue}}>
            Valider
          </button>
        </div>
      </div>
    </div>
  );
});

// Form inputs (fontSize 16px = pas de zoom iOS)
const FormInput = memo(({ label, value, onChange, placeholder, autoFocus, type = 'text' }) => (
  <div>
    {label && <label className="block text-[13px] font-medium mb-1.5 px-1" style={{color: iOS.textSecondary}}>{label}</label>}
    <input
      type={type}
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      autoFocus={autoFocus}
      autoComplete="off"
      autoCorrect="off"
      spellCheck="false"
      className="w-full px-4 py-3 rounded-xl focus:outline-none transition-colors"
      style={{
        background: iOS.surface2, color: iOS.text,
        fontSize: '16px', border: '1px solid transparent'
      }}
      onFocus={e => e.target.style.borderColor = iOS.blue}
      onBlur={e => e.target.style.borderColor = 'transparent'}
    />
  </div>
));

const FormSelect = memo(({ label, value, onChange, options }) => (
  <div>
    {label && <label className="block text-[13px] font-medium mb-1.5 px-1" style={{color: iOS.textSecondary}}>{label}</label>}
    <select
      value={value}
      onChange={e => { haptic('light'); onChange(e.target.value); }}
      className="w-full px-4 py-3 rounded-xl focus:outline-none capitalize appearance-none"
      style={{
        background: iOS.surface2, color: iOS.text, fontSize: '16px',
        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='14' viewBox='0 0 10 14'%3E%3Cpath fill='%238E8E93' d='M5 0L0 5h10zM5 14L0 9h10z'/%3E%3C/svg%3E")`,
        backgroundRepeat: 'no-repeat', backgroundPosition: 'right 14px center', paddingRight: '38px'
      }}>
      {options.map(o => <option key={o} value={o} style={{background: iOS.surface}}>{o}</option>)}
    </select>
  </div>
));

// Toast iOS
const Toast = memo(({ toast }) => {
  if (!toast) return null;
  const colors = { success: iOS.green, error: iOS.red, info: iOS.blue };
  const Icon = toast.type === 'error' ? AlertCircle : Check;
  return (
    <div className="fixed left-1/2 -translate-x-1/2 z-[70] px-4 py-3 rounded-full flex items-center gap-2 backdrop-blur-2xl"
      style={{
        background: 'rgba(44,44,46,0.95)',
        bottom: 'calc(env(safe-area-inset-bottom) + 90px)',
        animation: 'toastIn 0.3s cubic-bezier(0.32, 0.72, 0, 1)',
        boxShadow: '0 8px 24px rgba(0,0,0,0.4)'
      }}>
      <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0" style={{background: colors[toast.type] || iOS.blue}}>
        <Icon size={12} strokeWidth={3} color="white" />
      </div>
      <span className="text-[14px] font-medium" style={{color: iOS.text}}>{toast.message}</span>
    </div>
  );
});

// Liste iOS (comme Rappels/Réglages)
const ListGroup = memo(({ children, header, footer }) => (
  <div className="mb-6">
    {header && <div className="px-4 pb-1.5 text-[13px] uppercase tracking-wide" style={{color: iOS.textSecondary}}>{header}</div>}
    <div className="rounded-[10px] overflow-hidden" style={{background: iOS.surface}}>
      {children}
    </div>
    {footer && <div className="px-4 pt-1.5 text-[13px]" style={{color: iOS.textSecondary}}>{footer}</div>}
  </div>
));

const ListRow = memo(({ icon: Icon, iconBg, label, value, onClick, rightIcon = true, destructive, disabled, noChevron }) => (
  <button
    onClick={onClick ? () => { haptic('light'); onClick(); } : undefined}
    disabled={disabled}
    className="w-full flex items-center gap-3 px-4 py-2.5 active:bg-white/5 transition-colors disabled:opacity-40"
    style={{borderBottom: `0.5px solid ${iOS.separator}`, minHeight: '44px'}}>
    {Icon && (
      <div className="w-[29px] h-[29px] rounded-[7px] flex items-center justify-center flex-shrink-0" style={{background: iconBg || iOS.blue}}>
        <Icon size={16} color="white" strokeWidth={2.5} />
      </div>
    )}
    <span className="flex-1 text-left text-[17px]" style={{color: destructive ? iOS.red : iOS.text}}>{label}</span>
    {value && <span className="text-[15px]" style={{color: iOS.textSecondary}}>{value}</span>}
    {onClick && rightIcon && !noChevron && <CR size={14} style={{color: iOS.textTertiary}} strokeWidth={2.5} />}
  </button>
));

// ============================================================================
// COMPOSANT PRINCIPAL
// ============================================================================
export default function App() {
  const [view, setView] = useState('accueil');
  const [data, setData] = useState({ items: [], planning: {}, outfits: [], history: {} });
  const [loading, setLoading] = useState(true);

  // Modales
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedDay, setSelectedDay] = useState(null);
  const [viewingImage, setViewingImage] = useState(null);
  const [showOutfitModal, setShowOutfitModal] = useState(false);
  const [editingOutfit, setEditingOutfit] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [itemActionSheet, setItemActionSheet] = useState(null);

  // Dialogs
  const [alertData, setAlertData] = useState(null);
  const [promptData, setPromptData] = useState(null);

  // Filtres
  const [filterCategory, setFilterCategory] = useState('tout');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortMode, setSortMode] = useState('recent');

  // Calendrier
  const [currentDate, setCurrentDate] = useState(new Date());

  // Reco
  const [recommendation, setRecommendation] = useState(null);
  const [occasion, setOccasion] = useState('décontracté');
  const [meteo, setMeteo] = useState('doux');
  const [useRealMeteo, setUseRealMeteo] = useState(false);

  // Privacy & PWA
  const [privacyMode, setPrivacyMode] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);

  // Toast
  const [toast, setToast] = useState(null);

  const { items, planning, outfits, history } = data;

  // Chargement initial
  useEffect(() => {
    (async () => {
      try {
        const old = localStorage.getItem('garde-robe-data-v1');
        if (old && !(await dbGet('main'))) {
          await dbSet('main', JSON.parse(old));
          localStorage.removeItem('garde-robe-data-v1');
        }
        const stored = await dbGet('main');
        if (stored) {
          setData({
            items: stored.items || [],
            planning: stored.planning || {},
            outfits: stored.outfits || [],
            history: stored.history || {}
          });
        } else {
          setShowOnboarding(true);
        }
      } catch (e) { console.error(e); }
      setLoading(false);
    })();

    const handler = (e) => { e.preventDefault(); setInstallPrompt(e); };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery), 200);
    return () => clearTimeout(t);
  }, [searchQuery]);

  // Météo réelle
  useEffect(() => {
    if (!useRealMeteo || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(async (pos) => {
      try {
        const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${pos.coords.latitude}&longitude=${pos.coords.longitude}&current=temperature_2m,precipitation`);
        const d = await r.json();
        const t = d.current?.temperature_2m;
        const p = d.current?.precipitation;
        if (p > 0.5) setMeteo('pluvieux');
        else if (t < 8) setMeteo('froid');
        else if (t > 22) setMeteo('chaud');
        else setMeteo('doux');
      } catch {}
    }, () => {}, { timeout: 5000 });
  }, [useRealMeteo]);

  // Helpers
  const updateData = useCallback(async (newData) => {
    setData(newData);
    try { await dbSet('main', newData); } catch (e) { console.error(e); }
  }, []);

  const showToast = useCallback((message, type = 'success') => {
    haptic(type === 'error' ? 'error' : 'success');
    setToast({ message, type });
    setTimeout(() => setToast(null), 2500);
  }, []);

  const saveItem = useCallback(async (item) => {
    const id = item.id || `${Date.now()}_${Math.random().toString(36).slice(2,7)}`;
    const toSave = {
      ...item, id,
      createdAt: item.createdAt || Date.now(),
      portCount: item.portCount || 0,
      lastWorn: item.lastWorn || null,
      auSale: item.auSale || false,
      favori: item.favori || false,
      images: item.images || (item.image ? [item.image] : [])
    };
    const newItems = item.id ? items.map(i => i.id === id ? toSave : i) : [...items, toSave];
    await updateData({ ...data, items: newItems });
    showToast(item.id ? 'Pièce mise à jour' : 'Pièce ajoutée');
  }, [items, data, updateData, showToast]);

  const deleteItem = useCallback(async (id) => {
    const newItems = items.filter(i => i.id !== id);
    const cleanPlanning = {};
    Object.entries(planning).forEach(([d, ids]) => {
      const f = ids.filter(i => i !== id);
      if (f.length) cleanPlanning[d] = f;
    });
    const cleanOutfits = outfits.map(o => ({ ...o, pieces: o.pieces.filter(p => p !== id) })).filter(o => o.pieces.length > 0);
    await updateData({ ...data, items: newItems, planning: cleanPlanning, outfits: cleanOutfits });
    showToast('Pièce supprimée');
  }, [items, planning, outfits, data, updateData, showToast]);

  const toggleSale = useCallback(async (id) => {
    const newItems = items.map(i => i.id === id ? { ...i, auSale: !i.auSale } : i);
    await updateData({ ...data, items: newItems });
    const it = newItems.find(i => i.id === id);
    showToast(it.auSale ? 'Au panier à linge' : 'Retiré du lavage');
  }, [items, data, updateData, showToast]);

  const toggleFavori = useCallback(async (id) => {
    const newItems = items.map(i => i.id === id ? { ...i, favori: !i.favori } : i);
    await updateData({ ...data, items: newItems });
  }, [items, data, updateData]);

  const marquerPortee = useCallback(async (itemIds, date = new Date()) => {
    const dKey = formatDateKey(date);
    const newItems = items.map(i => itemIds.includes(i.id)
      ? { ...i, portCount: (i.portCount || 0) + 1, lastWorn: Date.now() } : i);
    const newHistory = { ...history, [dKey]: itemIds };
    await updateData({ ...data, items: newItems, history: newHistory });
    showToast('Tenue enregistrée');
  }, [items, history, data, updateData, showToast]);

  const installer = useCallback(async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  }, [installPrompt]);

  const exportData = useCallback(async () => {
    try {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `garde-robe-${formatDateKey(new Date())}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Sauvegarde exportée');
    } catch { showToast('Erreur export', 'error'); }
  }, [data, showToast]);

  const importData = useCallback(async (file) => {
    try {
      const text = await file.text();
      const imp = JSON.parse(text);
      if (!imp.items) throw new Error('Invalide');
      setAlertData({
        title: 'Importer la sauvegarde ?',
        message: `${imp.items.length} pièces seront importées et remplaceront les données actuelles.`,
        destructive: true,
        confirmLabel: 'Importer',
        onConfirm: async () => {
          await updateData({
            items: imp.items || [], planning: imp.planning || {},
            outfits: imp.outfits || [], history: imp.history || {}
          });
          showToast('Sauvegarde importée');
          setAlertData(null);
        },
        onCancel: () => setAlertData(null)
      });
    } catch { showToast('Fichier invalide', 'error'); }
  }, [updateData, showToast]);

  const genererRecommandation = useCallback(() => {
    haptic('medium');
    setRecommendation(null);
    setTimeout(() => setRecommendation(recommanderTenue(items, occasion, meteo)), 150);
  }, [items, occasion, meteo]);

  const shuffleOutfit = useCallback(() => {
    haptic('medium');
    setRecommendation(recommanderTenue(items, occasion, meteo));
  }, [items, occasion, meteo]);

  // Stats
  const stats = useMemo(() => {
    if (!items.length) return null;
    const colorCount = {};
    items.forEach(i => { colorCount[i.couleur] = (colorCount[i.couleur] || 0) + 1; });
    return {
      total: items.length,
      neverWorn: items.filter(i => !i.portCount).length,
      auSale: items.filter(i => i.auSale).length,
      favoris: items.filter(i => i.favori).length,
      topColors: Object.entries(colorCount).sort((a,b) => b[1]-a[1]).slice(0, 5),
      mostWorn: [...items].sort((a,b) => (b.portCount||0) - (a.portCount||0)).slice(0, 5),
      leastWorn: items.filter(i => !i.portCount).slice(0, 6)
    };
  }, [items]);

  const itemsFiltres = useMemo(() => {
    let list = [...items];
    if (filterCategory !== 'tout') list = list.filter(i => i.categorie === filterCategory);
    if (debouncedSearch.trim()) {
      const q = debouncedSearch.toLowerCase().trim();
      list = list.filter(i =>
        i.nom.toLowerCase().includes(q) ||
        (i.marque || '').toLowerCase().includes(q) ||
        (i.notes || '').toLowerCase().includes(q) ||
        i.couleur.includes(q) || i.categorie.includes(q)
      );
    }
    if (sortMode === 'recent') list.sort((a,b) => (b.createdAt||0) - (a.createdAt||0));
    else if (sortMode === 'couleur') list.sort((a,b) => a.couleur.localeCompare(b.couleur));
    else if (sortMode === 'jamais_porte') list.sort((a,b) => (a.portCount||0) - (b.portCount||0));
    else if (sortMode === 'favori') list.sort((a,b) => (b.favori?1:0) - (a.favori?1:0));
    return list;
  }, [items, filterCategory, debouncedSearch, sortMode]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{background: iOS.bg}}>
        <div className="w-8 h-8 rounded-full border-[3px] animate-spin" style={{borderColor: iOS.surface3, borderTopColor: iOS.blue}}></div>
      </div>
    );
  }

  const sectionAccent = SECTION_COLORS[view];

  return (
    <div className="min-h-screen pb-24" style={{background: iOS.bg, color: iOS.text, fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif'}}>
      {/* Header large title iOS */}
      <header className="sticky top-0 z-30 backdrop-blur-xl safe-top" style={{background: 'rgba(0,0,0,0.72)'}}>
        <div className="max-w-2xl mx-auto px-4 pt-3 pb-3 flex items-center justify-between">
          <div>
            <h1 className="text-[28px] font-bold leading-tight" style={{color: iOS.text}}>
              {view === 'accueil' && (new Date().getHours() < 6 ? 'Bonne nuit' : new Date().getHours() < 12 ? 'Bonjour' : new Date().getHours() < 18 ? 'Bon après-midi' : 'Bonsoir')}
              {view === 'garderobe' && 'Garde-robe'}
              {view === 'recommandations' && 'Styliste'}
              {view === 'tenues' && 'Tenues'}
              {view === 'calendrier' && 'Agenda'}
              {view === 'stats' && 'Analytics'}
            </h1>
            <div className="text-[13px] mt-0.5" style={{color: iOS.textSecondary}}>
              {view === 'accueil' && new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
              {view === 'garderobe' && `${items.length} pièce${items.length !== 1 ? 's' : ''}`}
              {view === 'recommandations' && 'Basé sur ta garde-robe'}
              {view === 'tenues' && `${outfits.length} tenue${outfits.length !== 1 ? 's' : ''}`}
              {view === 'calendrier' && currentDate.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
              {view === 'stats' && 'Mon profil mode'}
            </div>
          </div>
          <div className="flex gap-2">
            {view === 'garderobe' && items.length > 0 && (
              <TouchButton onClick={() => { setEditingItem(null); setShowAddModal(true); }}
                className="w-9 h-9 rounded-full" style={{background: iOS.surface2}} ariaLabel="Ajouter">
                <Plus size={20} style={{color: sectionAccent}} strokeWidth={2.5} />
              </TouchButton>
            )}
            <TouchButton onClick={() => setShowSettings(true)}
              className="w-9 h-9 rounded-full" style={{background: iOS.surface2}} ariaLabel="Réglages">
              <Settings size={17} style={{color: iOS.textSecondary}} strokeWidth={2} />
            </TouchButton>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-2xl mx-auto px-4 pt-2 pb-4">
        {view === 'accueil' && (
          <AccueilView {...{ items, outfits, planning, history, stats, setView, setViewingImage, marquerPortee, setEditingItem, setShowAddModal, occasion, setOccasion, meteo, setMeteo, genererRecommandation, sectionAccent }} />
        )}
        {view === 'garderobe' && (
          <GarderobeView {...{ items, itemsFiltres, filterCategory, setFilterCategory, searchQuery, setSearchQuery, sortMode, setSortMode, setEditingItem, setShowAddModal, setViewingImage, setItemActionSheet, privacyMode, sectionAccent }} />
        )}
        {view === 'recommandations' && (
          <RecommandationsView {...{ items, occasion, setOccasion, meteo, setMeteo, useRealMeteo, setUseRealMeteo, recommendation, genererRecommandation, shuffleOutfit, setViewingImage, marquerPortee, outfits, updateData, data, setPromptData, showToast, sectionAccent }} />
        )}
        {view === 'tenues' && (
          <TenuesView {...{ outfits, items, setEditingOutfit, setShowOutfitModal, marquerPortee, updateData, data, setViewingImage, setAlertData, sectionAccent }} />
        )}
        {view === 'calendrier' && (
          <CalendrierView {...{ currentDate, setCurrentDate, planning, history, items, setSelectedDay, setShowAssignModal, sectionAccent }} />
        )}
        {view === 'stats' && (
          <StatsView {...{ stats, setViewingImage, sectionAccent }} />
        )}
      </main>

      {/* Tab Bar iOS (en bas) */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 backdrop-blur-xl" style={{background: 'rgba(22,22,22,0.88)', borderTop: `0.5px solid ${iOS.separator}`, paddingBottom: 'env(safe-area-inset-bottom)'}}>
        <div className="max-w-2xl mx-auto flex">
          {[
            { id: 'accueil', label: 'Accueil', icon: Home },
            { id: 'garderobe', label: 'Pièces', icon: Archive },
            { id: 'recommandations', label: 'Styliste', icon: Sparkles },
            { id: 'calendrier', label: 'Agenda', icon: Calendar },
            { id: 'stats', label: 'Stats', icon: BarChart3 }
          ].map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => { haptic('light'); setView(id); }}
              className="flex-1 flex flex-col items-center gap-0.5 py-2 active:opacity-60 transition-opacity"
              style={{minHeight: '49px'}}>
              <Icon size={24} strokeWidth={view === id ? 2.2 : 1.8}
                style={{color: view === id ? SECTION_COLORS[id] : iOS.textSecondary}} />
              <span className="text-[10px] font-medium"
                style={{color: view === id ? SECTION_COLORS[id] : iOS.textSecondary}}>
                {label}
              </span>
            </button>
          ))}
        </div>
      </nav>

      {/* Modales */}
      <ItemModal
        open={showAddModal}
        editingItem={editingItem}
        onClose={() => { setShowAddModal(false); setEditingItem(null); }}
        onSave={saveItem}
      />
      <AssignModal
        open={showAssignModal}
        selectedDay={selectedDay}
        planning={planning}
        items={items}
        outfits={outfits}
        data={data}
        updateData={updateData}
        marquerPortee={marquerPortee}
        onClose={() => setShowAssignModal(false)}
        showToast={showToast}
      />
      <OutfitModal
        open={showOutfitModal}
        editingOutfit={editingOutfit}
        items={items}
        outfits={outfits}
        data={data}
        updateData={updateData}
        showToast={showToast}
        onClose={() => { setShowOutfitModal(false); setEditingOutfit(null); }}
      />
      <SettingsModal
        open={showSettings}
        installPrompt={installPrompt}
        installer={installer}
        privacyMode={privacyMode}
        setPrivacyMode={setPrivacyMode}
        exportData={exportData}
        importData={importData}
        onClose={() => setShowSettings(false)}
      />
      <ImageViewer viewingImage={viewingImage} onClose={() => setViewingImage(null)} />
      <OnboardingModal
        open={showOnboarding}
        onClose={() => setShowOnboarding(false)}
        onAdd={() => { setShowOnboarding(false); setShowAddModal(true); }}
      />
      <ItemActionSheet
        item={itemActionSheet}
        onClose={() => setItemActionSheet(null)}
        onEdit={(item) => { setItemActionSheet(null); setEditingItem(item); setShowAddModal(true); }}
        onToggleFav={(id) => { toggleFavori(id); setItemActionSheet(null); }}
        onToggleSale={(id) => { toggleSale(id); setItemActionSheet(null); }}
        onDelete={(item) => {
          setItemActionSheet(null);
          setAlertData({
            title: 'Supprimer cette pièce ?',
            message: `"${item.nom}" sera définitivement supprimée.`,
            destructive: true, confirmLabel: 'Supprimer',
            onConfirm: () => { deleteItem(item.id); setAlertData(null); },
            onCancel: () => setAlertData(null)
          });
        }}
      />
      <Alert open={!!alertData} {...(alertData || {})} />
      <Prompt open={!!promptData} {...(promptData || {})} />
      <Toast toast={toast} />
    </div>
  );
}

// ============================================================================
// VUE ACCUEIL (tableau de bord)
// ============================================================================
const AccueilView = memo(({ items, outfits, planning, history, stats, setView, setViewingImage, marquerPortee, setEditingItem, setShowAddModal, occasion, setOccasion, meteo, setMeteo, genererRecommandation, sectionAccent }) => {
  const todayKey = formatDateKey(new Date());
  const plannedToday = planning[todayKey] || [];
  const plannedItems = plannedToday.map(id => items.find(i => i.id === id)).filter(Boolean);

  const recentItems = useMemo(() => {
    return [...items].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 4);
  }, [items]);

  const neverWornItems = useMemo(() => {
    return items.filter(i => !i.portCount && !i.auSale).slice(0, 6);
  }, [items]);

  const MeteoIcon = METEO_ICONS[meteo] || Cloud;

  // État vide
  if (items.length === 0) {
    return (
      <div className="text-center py-20 px-6">
        <div className="w-20 h-20 rounded-3xl mx-auto mb-5 flex items-center justify-center"
          style={{background: `linear-gradient(135deg, ${iOS.blue}, ${iOS.purple})`}}>
          <Shirt size={40} color="white" strokeWidth={1.5} />
        </div>
        <h2 className="text-[22px] font-bold mb-2">Bienvenue</h2>
        <p className="text-[15px] mb-6" style={{color: iOS.textSecondary}}>
          Commence par ajouter tes premières pièces pour voir ton tableau de bord.
        </p>
        <button onClick={() => { haptic('medium'); setEditingItem(null); setShowAddModal(true); }}
          className="px-6 py-3 rounded-full font-semibold text-[15px] active:opacity-70 transition-opacity"
          style={{background: iOS.blue, color: 'white'}}>
          Ajouter ma première pièce
        </button>
      </div>
    );
  }

  return (
    <>
      {/* Carte tenue du jour */}
      {plannedItems.length > 0 ? (
        <div className="rounded-[14px] overflow-hidden mb-4"
          style={{background: `linear-gradient(135deg, ${sectionAccent}22, ${sectionAccent}08)`, border: `0.5px solid ${sectionAccent}44`}}>
          <div className="p-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-widest" style={{color: sectionAccent}}>Ta tenue du jour</div>
                <div className="text-[20px] font-bold mt-0.5">{plannedItems.length} pièce{plannedItems.length > 1 ? 's' : ''} planifiée{plannedItems.length > 1 ? 's' : ''}</div>
              </div>
              <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{background: sectionAccent}}>
                <Sparkles size={18} color="white" strokeWidth={2.5} />
              </div>
            </div>
            <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-1 px-1 mb-3">
              {plannedItems.map(p => (
                <Vignette key={p.id} item={p} size="lg" className="w-[72px] h-[72px]" onClick={() => setViewingImage(p)} />
              ))}
            </div>
            <button onClick={() => marquerPortee(plannedToday)}
              className="w-full py-2.5 rounded-[10px] font-semibold text-[14px] flex items-center justify-center gap-1.5 active:opacity-70 transition-opacity"
              style={{background: iOS.green, color: 'white'}}>
              <Check size={14} strokeWidth={2.5} /> J'ai porté cette tenue
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-[14px] overflow-hidden mb-4"
          style={{background: `linear-gradient(135deg, ${iOS.purple}22, ${iOS.purple}08)`, border: `0.5px solid ${iOS.purple}44`}}>
          <div className="p-4 flex items-center gap-3">
            <div className="w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0" style={{background: iOS.purple}}>
              <Wand2 size={20} color="white" strokeWidth={2.5} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[15px] font-semibold">Pas encore de tenue</div>
              <div className="text-[12px]" style={{color: iOS.textSecondary}}>Laisse le styliste t'aider</div>
            </div>
            <button onClick={() => { haptic('medium'); genererRecommandation(); setView('recommandations'); }}
              className="px-3.5 py-2 rounded-full font-semibold text-[13px] active:opacity-70 transition-opacity flex-shrink-0"
              style={{background: iOS.purple, color: 'white'}}>
              Générer
            </button>
          </div>
        </div>
      )}

      {/* Stats rapides */}
      <div className="grid grid-cols-4 gap-2 mb-4">
        <QuickStat icon={Shirt} label="Total" value={stats?.total || 0} color={iOS.blue} onClick={() => setView('garderobe')} />
        <QuickStat icon={Star} label="Favoris" value={stats?.favoris || 0} color={iOS.yellow} onClick={() => setView('garderobe')} />
        <QuickStat icon={Layers} label="Tenues" value={outfits.length} color={iOS.pink} onClick={() => setView('tenues')} />
        <QuickStat icon={Droplets} label="Lavage" value={stats?.auSale || 0} color={iOS.orange} onClick={() => setView('garderobe')} />
      </div>

      {/* Raccourcis rapides */}
      <div className="grid grid-cols-2 gap-2 mb-5">
        <button onClick={() => { haptic('light'); setView('recommandations'); }}
          className="rounded-[14px] p-4 text-left active:opacity-70 transition-opacity flex items-center gap-3"
          style={{background: iOS.surface}}>
          <div className="w-10 h-10 rounded-[10px] flex items-center justify-center" style={{background: iOS.purple}}>
            <Sparkles size={18} color="white" strokeWidth={2.5} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[15px] font-semibold">Styliste</div>
            <div className="text-[11px]" style={{color: iOS.textSecondary}}>Créer tenue</div>
          </div>
        </button>
        <button onClick={() => { haptic('light'); setView('calendrier'); }}
          className="rounded-[14px] p-4 text-left active:opacity-70 transition-opacity flex items-center gap-3"
          style={{background: iOS.surface}}>
          <div className="w-10 h-10 rounded-[10px] flex items-center justify-center" style={{background: iOS.orange}}>
            <Calendar size={18} color="white" strokeWidth={2.5} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[15px] font-semibold">Agenda</div>
            <div className="text-[11px]" style={{color: iOS.textSecondary}}>Planifier</div>
          </div>
        </button>
      </div>

      {/* Mes tenues (carrousel horizontal) */}
      {outfits.length > 0 && (
        <div className="mb-5">
          <div className="flex items-center justify-between mb-2.5 px-1">
            <div className="text-[18px] font-bold">Mes tenues</div>
            <button onClick={() => { haptic('light'); setView('tenues'); }}
              className="text-[14px] font-medium active:opacity-60"
              style={{color: iOS.pink}}>
              Voir tout
            </button>
          </div>
          <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 pb-2">
            {outfits.slice(0, 6).map(o => {
              const pieces = o.pieces.map(id => items.find(i => i.id === id)).filter(Boolean);
              return (
                <button key={o.id} onClick={() => { haptic('light'); setView('tenues'); }}
                  className="flex-shrink-0 w-[160px] rounded-[14px] p-3 text-left active:opacity-70 transition-opacity"
                  style={{background: iOS.surface}}>
                  <div className="grid grid-cols-2 gap-1 mb-2.5" style={{aspectRatio: '1'}}>
                    {pieces.slice(0, 4).map(p => (
                      <div key={p.id} className="rounded-lg overflow-hidden" style={{background: iOS.surface2}}>
                        {(p.images?.[0] || p.image) ? (
                          <img src={p.images?.[0] || p.image} alt="" loading="lazy" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center"
                            style={{background: `linear-gradient(135deg, ${getColorHex(p.couleur)}, ${getColorHex(p.couleur)}88)`}}>
                            <Shirt size={18} className="text-white/80" strokeWidth={1.5} />
                          </div>
                        )}
                      </div>
                    ))}
                    {pieces.length < 4 && [...Array(4 - pieces.length)].map((_, i) => (
                      <div key={`empty-${i}`} className="rounded-lg" style={{background: iOS.surface2}}></div>
                    ))}
                  </div>
                  <div className="text-[14px] font-semibold truncate">{o.nom}</div>
                  <div className="text-[11px]" style={{color: iOS.textSecondary}}>{pieces.length} pièce{pieces.length > 1 ? 's' : ''}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Pièces récentes */}
      {recentItems.length > 0 && (
        <div className="mb-5">
          <div className="flex items-center justify-between mb-2.5 px-1">
            <div className="text-[18px] font-bold">Récemment ajoutées</div>
            <button onClick={() => { haptic('light'); setView('garderobe'); }}
              className="text-[14px] font-medium active:opacity-60"
              style={{color: iOS.blue}}>
              Voir tout
            </button>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {recentItems.map(item => (
              <button key={item.id} onClick={() => setViewingImage(item)}
                className="rounded-[12px] overflow-hidden aspect-square active:opacity-70 transition-opacity"
                style={{background: iOS.surface}}>
                {(item.images?.[0] || item.image) ? (
                  <img src={item.images?.[0] || item.image} alt="" loading="lazy" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center"
                    style={{background: `linear-gradient(135deg, ${getColorHex(item.couleur)}, ${getColorHex(item.couleur)}88)`}}>
                    <Shirt size={26} className="text-white/80" strokeWidth={1.5} />
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Jamais portées */}
      {neverWornItems.length > 0 && (
        <div className="mb-5">
          <div className="flex items-center justify-between mb-2.5 px-1">
            <div>
              <div className="text-[18px] font-bold">À essayer</div>
              <div className="text-[12px]" style={{color: iOS.textSecondary}}>Pièces jamais portées</div>
            </div>
            <button onClick={() => { haptic('light'); setView('stats'); }}
              className="text-[14px] font-medium active:opacity-60"
              style={{color: iOS.green}}>
              Voir tout
            </button>
          </div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pb-2">
            {neverWornItems.map(item => (
              <button key={item.id} onClick={() => setViewingImage(item)}
                className="flex-shrink-0 w-[100px] active:opacity-70 transition-opacity">
                <div className="rounded-[12px] overflow-hidden aspect-[3/4] mb-1.5"
                  style={{background: iOS.surface}}>
                  {(item.images?.[0] || item.image) ? (
                    <img src={item.images?.[0] || item.image} alt="" loading="lazy" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center"
                      style={{background: `linear-gradient(135deg, ${getColorHex(item.couleur)}, ${getColorHex(item.couleur)}88)`}}>
                      <Shirt size={30} className="text-white/80" strokeWidth={1.5} />
                    </div>
                  )}
                </div>
                <div className="text-[12px] font-medium truncate">{item.nom}</div>
                <div className="text-[10px] capitalize" style={{color: iOS.textSecondary}}>{item.categorie}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
});

const QuickStat = memo(({ icon: Icon, label, value, color, onClick }) => (
  <button onClick={onClick ? () => { haptic('light'); onClick(); } : undefined}
    className="rounded-[14px] p-3 flex flex-col items-center gap-1 active:opacity-70 transition-opacity"
    style={{background: iOS.surface}}>
    <div className="w-7 h-7 rounded-[7px] flex items-center justify-center" style={{background: `${color}33`}}>
      <Icon size={14} color={color} strokeWidth={2.5} />
    </div>
    <div className="text-[20px] font-bold leading-none mt-1">{value}</div>
    <div className="text-[10px]" style={{color: iOS.textSecondary}}>{label}</div>
  </button>
));

// ============================================================================
// VUE GARDE-ROBE
// ============================================================================
const GarderobeView = memo(({ items, itemsFiltres, filterCategory, setFilterCategory, searchQuery, setSearchQuery, sortMode, setSortMode, setEditingItem, setShowAddModal, setViewingImage, setItemActionSheet, privacyMode, sectionAccent }) => {
  const auSale = items.filter(i => i.auSale).length;
  const [showSort, setShowSort] = useState(false);

  if (items.length === 0) {
    return (
      <div className="text-center py-20 px-6">
        <div className="w-20 h-20 rounded-2xl mx-auto mb-5 flex items-center justify-center" style={{background: iOS.surface}}>
          <Shirt size={40} style={{color: sectionAccent}} strokeWidth={1.5} />
        </div>
        <h2 className="text-[22px] font-bold mb-2">Aucune pièce</h2>
        <p className="text-[15px] mb-6" style={{color: iOS.textSecondary}}>
          Ajoute ta première pièce pour commencer ta garde-robe.
        </p>
        <button onClick={() => { haptic('medium'); setEditingItem(null); setShowAddModal(true); }}
          className="px-6 py-3 rounded-full font-semibold text-[15px] active:opacity-70 transition-opacity"
          style={{background: sectionAccent, color: 'white'}}>
          Ajouter une pièce
        </button>
      </div>
    );
  }

  return (
    <>
      {/* Search bar iOS */}
      <div className="relative mb-3">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{color: iOS.textSecondary}} strokeWidth={2.5} />
        <input type="search" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
          placeholder="Rechercher"
          autoCorrect="off" autoComplete="off"
          className="w-full pl-10 pr-4 py-2.5 rounded-[10px] focus:outline-none"
          style={{background: iOS.surface, color: iOS.text, fontSize: '16px'}} />
      </div>

      {/* Catégories scroll horizontal */}
      <div className="flex gap-2 mb-3 overflow-x-auto pb-2 -mx-4 px-4 no-scrollbar">
        {['tout', ...CATEGORIES].map(c => (
          <button key={c} onClick={() => { haptic('light'); setFilterCategory(c); }}
            className="px-3.5 py-1.5 rounded-full text-[14px] font-medium whitespace-nowrap capitalize active:opacity-70 transition-opacity"
            style={{
              background: filterCategory === c ? sectionAccent : iOS.surface,
              color: filterCategory === c ? 'white' : iOS.text
            }}>
            {c} {c !== 'tout' && <span className="opacity-60 text-[12px] ml-1">{items.filter(i => i.categorie === c).length}</span>}
          </button>
        ))}
      </div>

      {/* Sort + Alert lavage */}
      <div className="flex items-center justify-between mb-3 px-1">
        <button onClick={() => { haptic('light'); setShowSort(!showSort); }}
          className="flex items-center gap-1 text-[14px] font-medium active:opacity-60"
          style={{color: sectionAccent}}>
          Trier : {sortMode === 'recent' ? 'Récent' : sortMode === 'couleur' ? 'Couleur' : sortMode === 'jamais_porte' ? 'Jamais porté' : 'Favoris'}
        </button>
        <span className="text-[13px]" style={{color: iOS.textSecondary}}>{itemsFiltres.length} résultat{itemsFiltres.length !== 1 ? 's' : ''}</span>
      </div>

      {auSale > 0 && (
        <div className="mb-3 px-3.5 py-2.5 rounded-[10px] flex items-center gap-2.5" style={{background: `${iOS.orange}22`}}>
          <Droplets size={16} style={{color: iOS.orange}} />
          <div className="flex-1 text-[14px]" style={{color: iOS.text}}>
            <span className="font-semibold">{auSale} pièce{auSale > 1 ? 's' : ''}</span> au panier à linge
          </div>
        </div>
      )}

      {/* Grille 2 colonnes style Photos */}
      {itemsFiltres.length === 0 ? (
        <div className="text-center py-12 text-[15px]" style={{color: iOS.textSecondary}}>
          Aucun résultat
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          {itemsFiltres.map((item) => (
            <div key={item.id}
              onClick={() => { haptic('light'); setViewingImage(item); }}
              onContextMenu={(e) => { e.preventDefault(); haptic('medium'); setItemActionSheet(item); }}
              className={`relative rounded-[14px] overflow-hidden active:opacity-80 transition-opacity cursor-pointer ${item.auSale ? 'opacity-60' : ''}`}
              style={{background: iOS.surface, aspectRatio: '3/4'}}>
              {(item.images?.[0] || item.image) ? (
                <img src={item.images?.[0] || item.image} alt="" loading="lazy"
                  className={`w-full h-full object-cover ${privacyMode ? 'blur-2xl' : ''}`} />
              ) : (
                <div className="w-full h-full flex items-center justify-center"
                  style={{background: `linear-gradient(135deg, ${getColorHex(item.couleur)}, ${getColorHex(item.couleur)}66)`}}>
                  <Shirt size={56} className="text-white/70" strokeWidth={1.2} />
                </div>
              )}
              {/* Gradient bas pour texte */}
              <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/90 via-black/50 to-transparent">
                <div className="text-[15px] font-semibold text-white leading-tight line-clamp-1">{item.nom}</div>
                <div className="text-[11px] text-white/70 uppercase tracking-wider mt-0.5 capitalize">{item.categorie}</div>
              </div>
              {/* Badges haut */}
              <div className="absolute top-2 left-2 right-2 flex justify-between items-start">
                <div className="flex gap-1">
                  {item.favori && (
                    <div className="w-6 h-6 rounded-full flex items-center justify-center backdrop-blur-md" style={{background: 'rgba(0,0,0,0.5)'}}>
                      <Star size={11} fill={iOS.yellow} color={iOS.yellow} />
                    </div>
                  )}
                  {item.auSale && (
                    <div className="w-6 h-6 rounded-full flex items-center justify-center backdrop-blur-md" style={{background: iOS.orange}}>
                      <Droplets size={11} color="white" />
                    </div>
                  )}
                </div>
                <button onClick={(e) => { e.stopPropagation(); haptic('medium'); setItemActionSheet(item); }}
                  className="w-7 h-7 rounded-full flex items-center justify-center backdrop-blur-md active:opacity-60"
                  style={{background: 'rgba(0,0,0,0.5)'}}>
                  <MoreHorizontal size={14} color="white" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Action sheet trier */}
      <ActionSheet open={showSort} onCancel={() => setShowSort(false)} title="Trier les pièces"
        actions={[
          { label: 'Plus récent', onClick: () => { setSortMode('recent'); setShowSort(false); } },
          { label: 'Par couleur', onClick: () => { setSortMode('couleur'); setShowSort(false); } },
          { label: 'Jamais porté', onClick: () => { setSortMode('jamais_porte'); setShowSort(false); } },
          { label: 'Favoris d\'abord', onClick: () => { setSortMode('favori'); setShowSort(false); } }
        ]} />
    </>
  );
});

// ============================================================================
// VUE RECOMMANDATIONS
// ============================================================================
const RecommandationsView = memo(({ items, occasion, setOccasion, meteo, setMeteo, useRealMeteo, setUseRealMeteo, recommendation, genererRecommandation, shuffleOutfit, setViewingImage, marquerPortee, outfits, updateData, data, setPromptData, showToast, sectionAccent }) => {
  const MeteoIcon = METEO_ICONS[meteo] || Cloud;
  const available = items.filter(i => !i.auSale).length;

  return (
    <>
      <ListGroup>
        <div className="p-4 grid grid-cols-2 gap-3">
          <FormSelect label="Occasion" value={occasion} onChange={setOccasion} options={OCCASIONS} />
          <FormSelect label="Météo" value={meteo} onChange={setMeteo} options={METEOS} />
        </div>
        <button onClick={() => { haptic('light'); setUseRealMeteo(!useRealMeteo); }}
          className="w-full px-4 py-3 flex items-center gap-3 active:bg-white/5 transition-colors"
          style={{borderTop: `0.5px solid ${iOS.separator}`, minHeight: '44px'}}>
          <div className="w-[29px] h-[29px] rounded-[7px] flex items-center justify-center" style={{background: iOS.teal}}>
            <MeteoIcon size={15} color="white" strokeWidth={2.5} />
          </div>
          <span className="flex-1 text-left text-[16px]">Météo automatique</span>
          <div className="w-[51px] h-[31px] rounded-full p-0.5 transition-colors" style={{background: useRealMeteo ? iOS.green : iOS.surface3}}>
            <div className="w-[27px] h-[27px] rounded-full bg-white transition-transform"
              style={{transform: useRealMeteo ? 'translateX(20px)' : 'translateX(0)'}}></div>
          </div>
        </button>
      </ListGroup>

      <div className="text-[13px] mb-3 px-4" style={{color: iOS.textSecondary}}>
        {available} pièce{available !== 1 ? 's' : ''} disponible{available !== 1 ? 's' : ''}
      </div>

      <div className="grid grid-cols-2 gap-2 mb-4">
        <button onClick={genererRecommandation}
          className="py-3.5 rounded-[12px] font-semibold text-[15px] flex items-center justify-center gap-2 active:opacity-70 transition-opacity"
          style={{background: sectionAccent, color: 'white'}}>
          <Wand2 size={17} strokeWidth={2.5} /> Générer
        </button>
        <button onClick={shuffleOutfit} disabled={!recommendation}
          className="py-3.5 rounded-[12px] font-semibold text-[15px] flex items-center justify-center gap-2 active:opacity-70 transition-opacity disabled:opacity-40"
          style={{background: iOS.surface2, color: iOS.text}}>
          <Shuffle size={17} strokeWidth={2.5} /> Shuffle
        </button>
      </div>

      {recommendation?.error && (
        <div className="rounded-[12px] p-5 text-center text-[15px]" style={{background: iOS.surface, color: iOS.textSecondary}}>
          {recommendation.error}
        </div>
      )}

      {recommendation?.piecesData && (
        <div className="rounded-[14px] overflow-hidden" style={{background: iOS.surface}}>
          <div className="p-4 text-center" style={{borderBottom: `0.5px solid ${iOS.separator}`}}>
            <div className="text-[11px] font-semibold uppercase tracking-widest mb-1" style={{color: sectionAccent}}>Ta tenue</div>
            <h3 className="text-[22px] font-bold">{recommendation.titre}</h3>
          </div>
          {recommendation.piecesData.map((p, i) => (
            <button key={i} onClick={() => (p.images?.[0] || p.image) && setViewingImage(p)}
              className="w-full flex items-center gap-3 px-4 py-3 active:bg-white/5 transition-colors"
              style={{borderBottom: i < recommendation.piecesData.length - 1 ? `0.5px solid ${iOS.separator}` : 'none'}}>
              <Vignette item={p} size="md" />
              <div className="flex-1 text-left min-w-0">
                <div className="text-[16px] font-medium truncate">{p.nom}</div>
                <div className="text-[13px] capitalize" style={{color: iOS.textSecondary}}>{p.categorie} · {p.couleur}</div>
              </div>
              <CR size={14} style={{color: iOS.textTertiary}} strokeWidth={2.5} />
            </button>
          ))}
          <div className="px-4 py-3 text-[14px] italic" style={{color: iOS.textSecondary, borderTop: `0.5px solid ${iOS.separator}`}}>
            {recommendation.conseil}
          </div>
          <div className="grid grid-cols-2 gap-0" style={{borderTop: `0.5px solid ${iOS.separator}`}}>
            <button onClick={() => {
              setPromptData({
                title: 'Nouvelle tenue', placeholder: 'Nom', defaultValue: recommendation.titre,
                onSubmit: async (nom) => {
                  await updateData({ ...data, outfits: [...outfits, {
                    id: `o_${Date.now()}`, nom, pieces: recommendation.piecesData.map(p => p.id), createdAt: Date.now()
                  }] });
                  showToast('Tenue sauvegardée');
                  setPromptData(null);
                },
                onCancel: () => setPromptData(null)
              });
            }}
              className="py-3 text-[15px] font-medium active:bg-white/5 transition-colors flex items-center justify-center gap-2"
              style={{color: sectionAccent, borderRight: `0.5px solid ${iOS.separator}`}}>
              <Heart size={14} strokeWidth={2} /> Sauvegarder
            </button>
            <button onClick={() => marquerPortee(recommendation.piecesData.map(p => p.id))}
              className="py-3 text-[15px] font-medium active:bg-white/5 transition-colors flex items-center justify-center gap-2"
              style={{color: iOS.green}}>
              <Check size={14} strokeWidth={2.5} /> Porté
            </button>
          </div>
        </div>
      )}
    </>
  );
});

// ============================================================================
// VUE TENUES
// ============================================================================
const TenuesView = memo(({ outfits, items, setEditingOutfit, setShowOutfitModal, marquerPortee, updateData, data, setViewingImage, setAlertData, sectionAccent }) => {
  if (outfits.length === 0) {
    return (
      <>
        <button onClick={() => { haptic('medium'); setEditingOutfit(null); setShowOutfitModal(true); }}
          className="w-full py-3.5 mb-6 rounded-[12px] font-semibold text-[15px] flex items-center justify-center gap-2 active:opacity-70 transition-opacity"
          style={{background: sectionAccent, color: 'white'}}>
          <Plus size={18} strokeWidth={2.5} /> Créer une tenue
        </button>
        <div className="text-center py-12 px-6">
          <div className="w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center" style={{background: iOS.surface}}>
            <Layers size={30} style={{color: sectionAccent}} strokeWidth={1.5} />
          </div>
          <h2 className="text-[20px] font-bold mb-2">Aucune tenue</h2>
          <p className="text-[15px]" style={{color: iOS.textSecondary}}>
            Combine tes pièces en tenues réutilisables.
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <button onClick={() => { haptic('medium'); setEditingOutfit(null); setShowOutfitModal(true); }}
        className="w-full py-3 mb-4 rounded-[12px] font-semibold text-[15px] flex items-center justify-center gap-2 active:opacity-70 transition-opacity"
        style={{background: sectionAccent, color: 'white'}}>
        <Plus size={18} strokeWidth={2.5} /> Nouvelle tenue
      </button>

      <div className="space-y-3">
        {outfits.map(o => {
          const pieces = o.pieces.map(id => items.find(i => i.id === id)).filter(Boolean);
          return (
            <div key={o.id} className="rounded-[14px] overflow-hidden" style={{background: iOS.surface}}>
              <div className="flex items-center justify-between p-4">
                <div className="flex-1 min-w-0">
                  <div className="text-[17px] font-semibold truncate">{o.nom}</div>
                  <div className="text-[13px]" style={{color: iOS.textSecondary}}>{pieces.length} pièce{pieces.length > 1 ? 's' : ''}</div>
                </div>
                <div className="flex gap-1 ml-2">
                  <TouchButton onClick={() => { setEditingOutfit(o); setShowOutfitModal(true); }}
                    className="w-9 h-9 rounded-full" style={{background: iOS.surface2}} ariaLabel="Modifier">
                    <Edit3 size={15} style={{color: iOS.textSecondary}} />
                  </TouchButton>
                  <TouchButton onClick={() => setAlertData({
                    title: 'Supprimer cette tenue ?', destructive: true, confirmLabel: 'Supprimer',
                    onConfirm: () => { updateData({ ...data, outfits: outfits.filter(x => x.id !== o.id) }); setAlertData(null); },
                    onCancel: () => setAlertData(null)
                  })}
                    className="w-9 h-9 rounded-full" style={{background: iOS.surface2}} ariaLabel="Supprimer">
                    <Trash2 size={15} style={{color: iOS.red}} />
                  </TouchButton>
                </div>
              </div>
              <div className="px-4 pb-3 flex gap-2 overflow-x-auto no-scrollbar">
                {pieces.map(p => (
                  <div key={p.id} className="flex-shrink-0 w-[72px]">
                    <Vignette item={p} size="lg" className="w-[72px] h-[72px]" onClick={() => setViewingImage(p)} />
                    <div className="text-[10px] truncate mt-1" style={{color: iOS.textSecondary}}>{p.nom}</div>
                  </div>
                ))}
              </div>
              <button onClick={() => marquerPortee(o.pieces)}
                className="w-full py-2.5 text-[14px] font-medium active:bg-white/5 transition-colors flex items-center justify-center gap-1.5"
                style={{color: iOS.green, borderTop: `0.5px solid ${iOS.separator}`}}>
                <Check size={13} strokeWidth={2.5} /> Je porte cette tenue
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
});

// ============================================================================
// VUE CALENDRIER
// ============================================================================
const CalendrierView = memo(({ currentDate, setCurrentDate, planning, history, items, setSelectedDay, setShowAssignModal, sectionAccent }) => {
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startWeekday = (firstDay.getDay() + 6) % 7;
  const daysInMonth = lastDay.getDate();
  const joursSem = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

  const cells = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const today = new Date();
  const isToday = (d) => d && today.getDate() === d && today.getMonth() === month && today.getFullYear() === year;

  return (
    <>
      <div className="flex items-center justify-between mb-4 px-1">
        <TouchButton onClick={() => setCurrentDate(new Date(year, month - 1, 1))}
          className="w-9 h-9 rounded-full" style={{background: iOS.surface2}} ariaLabel="Mois précédent">
          <ChevronLeft size={18} style={{color: sectionAccent}} strokeWidth={2.5} />
        </TouchButton>
        <TouchButton onClick={() => setCurrentDate(new Date())}
          className="px-3 h-9 rounded-full" style={{background: iOS.surface2}} ariaLabel="Aujourd'hui">
          <span className="text-[14px] font-semibold" style={{color: sectionAccent}}>Aujourd'hui</span>
        </TouchButton>
        <TouchButton onClick={() => setCurrentDate(new Date(year, month + 1, 1))}
          className="w-9 h-9 rounded-full" style={{background: iOS.surface2}} ariaLabel="Mois suivant">
          <ChevronRight size={18} style={{color: sectionAccent}} strokeWidth={2.5} />
        </TouchButton>
      </div>

      <div className="rounded-[14px] p-3" style={{background: iOS.surface}}>
        <div className="grid grid-cols-7 mb-2">
          {joursSem.map((j, i) => (
            <div key={i} className="text-center text-[11px] font-semibold uppercase" style={{color: iOS.textSecondary}}>{j}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((d, i) => {
            if (d === null) return <div key={i} className="aspect-square"></div>;
            const dateObj = new Date(year, month, d);
            const key = formatDateKey(dateObj);
            const planned = planning[key] || [];
            const worn = history[key] || [];
            const ids = planned.length ? planned : worn;
            const has = ids.length > 0;
            return (
              <button key={i} onClick={() => { haptic('light'); setSelectedDay(dateObj); setShowAssignModal(true); }}
                className="aspect-square rounded-lg flex flex-col items-center justify-center relative active:opacity-60 transition-opacity"
                style={{background: isToday(d) ? sectionAccent : (has ? iOS.surface2 : 'transparent')}}>
                <div className="text-[15px] font-semibold" style={{color: isToday(d) ? 'white' : iOS.text}}>{d}</div>
                {has && (
                  <div className="flex gap-0.5 mt-0.5">
                    {ids.slice(0, 3).map(id => {
                      const it = items.find(x => x.id === id);
                      if (!it) return null;
                      return <div key={id} className="w-1 h-1 rounded-full" style={{background: isToday(d) ? 'white' : getColorHex(it.couleur)}}></div>;
                    })}
                  </div>
                )}
                {worn.length > 0 && !planned.length && (
                  <div className="absolute top-1 right-1 w-1 h-1 rounded-full" style={{background: iOS.green}}></div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 px-2 text-[13px] text-center" style={{color: iOS.textSecondary}}>
        Touche un jour pour planifier une tenue
      </div>
    </>
  );
});

// ============================================================================
// VUE STATS
// ============================================================================
const StatsView = memo(({ stats, setViewingImage, sectionAccent }) => {
  if (!stats) return (
    <div className="text-center py-20 px-6">
      <div className="w-20 h-20 rounded-2xl mx-auto mb-5 flex items-center justify-center" style={{background: iOS.surface}}>
        <BarChart3 size={40} style={{color: sectionAccent}} strokeWidth={1.5} />
      </div>
      <h2 className="text-[22px] font-bold mb-2">Aucune donnée</h2>
      <p className="text-[15px]" style={{color: iOS.textSecondary}}>Ajoute des pièces pour voir tes stats.</p>
    </div>
  );

  return (
    <>
      <div className="grid grid-cols-2 gap-2.5 mb-4">
        <StatCard label="Total" value={stats.total} color={iOS.blue} icon={Shirt} />
        <StatCard label="Jamais porté" value={stats.neverWorn} color={iOS.purple} icon={Sparkles} />
        <StatCard label="Favoris" value={stats.favoris} color={iOS.yellow} icon={Star} />
        <StatCard label="Au lavage" value={stats.auSale} color={iOS.orange} icon={Droplets} />
      </div>

      <ListGroup header="Couleurs dominantes">
        <div className="p-4 space-y-2.5">
          {stats.topColors.map(([c, n]) => (
            <div key={c} className="flex items-center gap-3">
              <div className="w-6 h-6 rounded-full flex-shrink-0" style={{background: getColorHex(c)}}></div>
              <div className="flex-1 text-[15px] capitalize">{c}</div>
              <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{background: iOS.surface2}}>
                <div className="h-full rounded-full" style={{width: `${(n/stats.total)*100}%`, background: sectionAccent}}></div>
              </div>
              <div className="text-[13px] w-8 text-right" style={{color: iOS.textSecondary}}>{n}</div>
            </div>
          ))}
        </div>
      </ListGroup>

      {stats.mostWorn.filter(i => i.portCount).length > 0 && (
        <ListGroup header="Plus portées">
          {stats.mostWorn.filter(i => i.portCount).map((i, idx) => (
            <button key={i.id} onClick={() => setViewingImage(i)}
              className="w-full flex items-center gap-3 px-4 py-2.5 active:bg-white/5"
              style={{borderBottom: idx < stats.mostWorn.filter(x => x.portCount).length - 1 ? `0.5px solid ${iOS.separator}` : 'none', minHeight: '56px'}}>
              <Vignette item={i} size="sm" />
              <div className="flex-1 text-left text-[15px] truncate">{i.nom}</div>
              <div className="text-[14px] font-semibold" style={{color: iOS.green}}>{i.portCount}×</div>
            </button>
          ))}
        </ListGroup>
      )}

      {stats.leastWorn.length > 0 && (
        <ListGroup header="Jamais portées" footer="Pense à les essayer !">
          <div className="p-3 grid grid-cols-3 gap-2">
            {stats.leastWorn.map(i => (
              <div key={i.id} onClick={() => setViewingImage(i)} className="cursor-pointer active:opacity-70">
                <Vignette item={i} size="lg" className="w-full aspect-square" />
                <div className="text-[11px] mt-1 truncate" style={{color: iOS.textSecondary}}>{i.nom}</div>
              </div>
            ))}
          </div>
        </ListGroup>
      )}
    </>
  );
});

const StatCard = memo(({ label, value, color, icon: Icon }) => (
  <div className="rounded-[14px] p-4" style={{background: iOS.surface}}>
    <div className="flex items-center justify-between mb-2">
      <div className="w-8 h-8 rounded-[8px] flex items-center justify-center" style={{background: `${color}33`}}>
        <Icon size={16} color={color} strokeWidth={2.5} />
      </div>
    </div>
    <div className="text-[28px] font-bold leading-none">{value}</div>
    <div className="text-[13px] mt-1" style={{color: iOS.textSecondary}}>{label}</div>
  </div>
));

// ============================================================================
// MODAL AJOUT/EDIT PIÈCE
// ============================================================================
const ItemModal = memo(({ open, editingItem, onClose, onSave }) => {
  const [form, setForm] = useState({ nom: '', categorie: 'hauts', couleur: 'noir', saison: 'toute saison', marque: '', notes: '', images: [] });
  const [uploading, setUploading] = useState(false);
  const cameraRef = useRef(null);
  const galleryRef = useRef(null);

  useEffect(() => {
    if (open) {
      setForm(editingItem || { nom: '', categorie: 'hauts', couleur: 'noir', saison: 'toute saison', marque: '', notes: '', images: [] });
    }
  }, [open, editingItem]);

  const handleImage = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    try {
      const compressed = await Promise.all(files.map(f => compressImage(f)));
      const newImages = [...(form.images || []), ...compressed].slice(0, 5);
      let autoColor = form.couleur;
      if ((!form.images || form.images.length === 0) && compressed[0]) {
        const detected = await detectDominantColor(compressed[0]);
        if (detected) autoColor = detected;
      }
      setForm(f => ({...f, images: newImages, couleur: autoColor}));
      haptic('success');
    } catch { haptic('error'); }
    setUploading(false);
    e.target.value = '';
  };

  const removeImage = (idx) => {
    setForm(f => ({...f, images: f.images.filter((_, i) => i !== idx)}));
    haptic('light');
  };

  const handleSave = () => {
    if (!form.nom.trim()) { haptic('error'); return; }
    onSave(form);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={editingItem ? 'Modifier' : 'Nouvelle pièce'} subtitle={editingItem ? 'Édition' : 'Ajouter'}>
      <div className="p-4 space-y-4">
        {/* Photos */}
        <div>
          <label className="block text-[13px] font-medium mb-2 px-1" style={{color: iOS.textSecondary}}>
            Photos ({form.images?.length || 0}/5)
          </label>
          {form.images?.length > 0 ? (
            <div className="grid grid-cols-3 gap-2">
              {form.images.map((img, idx) => (
                <div key={idx} className="relative aspect-square rounded-[12px] overflow-hidden" style={{background: iOS.surface2}}>
                  <img src={img} alt="" className="w-full h-full object-cover" />
                  <button onClick={() => removeImage(idx)}
                    className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full flex items-center justify-center active:opacity-70"
                    style={{background: 'rgba(0,0,0,0.7)'}}>
                    <X size={12} color="white" />
                  </button>
                  {idx === 0 && <div className="absolute bottom-1.5 left-1.5 text-[9px] px-2 py-0.5 rounded-full font-bold" style={{background: iOS.blue, color: 'white'}}>PRINCIPALE</div>}
                </div>
              ))}
              {form.images.length < 5 && (
                <button onClick={() => galleryRef.current?.click()}
                  className="aspect-square rounded-[12px] flex items-center justify-center active:opacity-60"
                  style={{background: iOS.surface2, border: `1px dashed ${iOS.surface3}`}}>
                  <Plus size={24} style={{color: iOS.blue}} />
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => cameraRef.current?.click()} disabled={uploading}
                className="aspect-square rounded-[12px] flex flex-col items-center justify-center gap-2 active:opacity-60 transition-opacity"
                style={{background: iOS.surface2}}>
                <Camera size={28} style={{color: iOS.blue}} strokeWidth={1.8} />
                <span className="text-[13px] font-medium" style={{color: iOS.text}}>{uploading ? '...' : 'Appareil'}</span>
              </button>
              <button onClick={() => galleryRef.current?.click()} disabled={uploading}
                className="aspect-square rounded-[12px] flex flex-col items-center justify-center gap-2 active:opacity-60 transition-opacity"
                style={{background: iOS.surface2}}>
                <ImageIcon size={28} style={{color: iOS.purple}} strokeWidth={1.8} />
                <span className="text-[13px] font-medium" style={{color: iOS.text}}>Galerie</span>
              </button>
            </div>
          )}
          <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={handleImage} className="hidden" />
          <input ref={galleryRef} type="file" accept="image/*" multiple onChange={handleImage} className="hidden" />
        </div>

        <FormInput label="Nom" value={form.nom} onChange={v => setForm(f => ({...f, nom: v}))} placeholder="Ex: Chemise en lin blanche" autoFocus={!editingItem} />
        <div className="grid grid-cols-2 gap-3">
          <FormSelect label="Catégorie" value={form.categorie} onChange={v => setForm(f => ({...f, categorie: v}))} options={CATEGORIES} />
          <FormSelect label="Couleur" value={form.couleur} onChange={v => setForm(f => ({...f, couleur: v}))} options={COULEURS} />
        </div>
        <FormSelect label="Saison" value={form.saison} onChange={v => setForm(f => ({...f, saison: v}))} options={SAISONS} />
        <FormInput label="Marque" value={form.marque} onChange={v => setForm(f => ({...f, marque: v}))} placeholder="Optionnel" />
        <div>
          <label className="block text-[13px] font-medium mb-1.5 px-1" style={{color: iOS.textSecondary}}>Notes</label>
          <textarea value={form.notes} onChange={e => setForm(f => ({...f, notes: e.target.value}))}
            rows="2" placeholder="Matière, coupe, souvenirs..."
            className="w-full px-4 py-3 rounded-xl focus:outline-none resize-none"
            style={{background: iOS.surface2, color: iOS.text, fontSize: '16px'}} />
        </div>

        <button onClick={handleSave}
          className="w-full py-3.5 rounded-[12px] font-semibold text-[16px] active:opacity-70 transition-opacity"
          style={{background: iOS.blue, color: 'white'}}>
          {editingItem ? 'Mettre à jour' : 'Ajouter'}
        </button>
      </div>
    </Modal>
  );
});

// ============================================================================
// MODAL PLANIFICATION
// ============================================================================
const AssignModal = memo(({ open, selectedDay, planning, items, outfits, data, updateData, marquerPortee, onClose, showToast }) => {
  const [tab, setTab] = useState('plan');

  if (!selectedDay) return null;
  const dateKey = formatDateKey(selectedDay);
  const planned = planning[dateKey] || [];

  const toggleItem = async (id) => {
    haptic('light');
    const next = planned.includes(id) ? planned.filter(i => i !== id) : [...planned, id];
    const newP = { ...planning };
    if (next.length) newP[dateKey] = next; else delete newP[dateKey];
    await updateData({ ...data, planning: newP });
  };

  const applyOutfit = async (o) => {
    haptic('medium');
    await updateData({ ...data, planning: { ...planning, [dateKey]: [...o.pieces] } });
    showToast(`"${o.nom}" planifiée`);
  };

  return (
    <Modal open={open} onClose={onClose}
      title={selectedDay.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
      subtitle="Planification" accent={iOS.orange}>
      <div className="p-4">
        <div className="flex gap-1 p-1 rounded-[10px] mb-4" style={{background: iOS.surface2}}>
          <button onClick={() => { haptic('light'); setTab('plan'); }}
            className="flex-1 py-2 rounded-[7px] text-[14px] font-semibold transition-colors"
            style={{background: tab === 'plan' ? iOS.surface3 : 'transparent', color: iOS.text}}>
            Pièces
          </button>
          <button onClick={() => { haptic('light'); setTab('outfit'); }}
            className="flex-1 py-2 rounded-[7px] text-[14px] font-semibold transition-colors"
            style={{background: tab === 'outfit' ? iOS.surface3 : 'transparent', color: iOS.text}}>
            Tenues
          </button>
        </div>

        {items.length === 0 ? (
          <p className="text-center py-8 text-[15px]" style={{color: iOS.textSecondary}}>Ajoute des pièces d'abord.</p>
        ) : tab === 'outfit' ? (
          outfits.length === 0 ? (
            <p className="text-center py-8 text-[15px]" style={{color: iOS.textSecondary}}>Aucune tenue sauvegardée.</p>
          ) : (
            <div className="space-y-2">
              {outfits.map(o => (
                <button key={o.id} onClick={() => applyOutfit(o)}
                  className="w-full p-3 rounded-[12px] text-left active:opacity-70 transition-opacity"
                  style={{background: iOS.surface2}}>
                  <div className="text-[16px] font-semibold">{o.nom}</div>
                  <div className="text-[13px]" style={{color: iOS.textSecondary}}>{o.pieces.length} pièces</div>
                </button>
              ))}
            </div>
          )
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {items.map(item => {
              const selected = planned.includes(item.id);
              return (
                <button key={item.id} onClick={() => toggleItem(item.id)}
                  className="p-2.5 rounded-[12px] text-left active:opacity-70 transition-opacity relative"
                  style={{background: selected ? `${iOS.blue}33` : iOS.surface2, border: selected ? `1.5px solid ${iOS.blue}` : '1.5px solid transparent'}}>
                  <div className="flex items-center gap-2 mb-1.5">
                    <Vignette item={item} size="sm" />
                    <div className="flex-1 min-w-0 text-[11px] uppercase tracking-wide" style={{color: iOS.textSecondary}}>{item.categorie}</div>
                    {selected && (
                      <div className="w-5 h-5 rounded-full flex items-center justify-center" style={{background: iOS.blue}}>
                        <Check size={11} color="white" strokeWidth={3} />
                      </div>
                    )}
                  </div>
                  <div className="text-[13px] font-medium line-clamp-1">{item.nom}</div>
                </button>
              );
            })}
          </div>
        )}

        {planned.length > 0 && (
          <button onClick={() => { marquerPortee(planned, selectedDay); onClose(); }}
            className="mt-4 w-full py-3 rounded-[12px] font-semibold text-[15px] flex items-center justify-center gap-2 active:opacity-70 transition-opacity"
            style={{background: iOS.green, color: 'white'}}>
            <Check size={16} strokeWidth={2.5} /> Marquer comme porté
          </button>
        )}
      </div>
    </Modal>
  );
});

// ============================================================================
// MODAL TENUE
// ============================================================================
const OutfitModal = memo(({ open, editingOutfit, items, outfits, data, updateData, showToast, onClose }) => {
  const [form, setForm] = useState({ nom: '', pieces: [] });

  useEffect(() => {
    if (open) setForm(editingOutfit || { nom: '', pieces: [] });
  }, [open, editingOutfit]);

  const toggle = (id) => {
    haptic('light');
    setForm(f => ({ ...f, pieces: f.pieces.includes(id) ? f.pieces.filter(p => p !== id) : [...f.pieces, id] }));
  };

  const save = async () => {
    if (!form.nom.trim() || form.pieces.length === 0) { haptic('error'); return; }
    const outfit = editingOutfit
      ? { ...editingOutfit, ...form }
      : { ...form, id: `o_${Date.now()}`, createdAt: Date.now() };
    const newOutfits = editingOutfit
      ? outfits.map(o => o.id === editingOutfit.id ? outfit : o)
      : [...outfits, outfit];
    await updateData({ ...data, outfits: newOutfits });
    showToast('Tenue sauvegardée');
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose}
      title={editingOutfit ? 'Modifier la tenue' : 'Nouvelle tenue'}
      subtitle="Collection" accent={iOS.pink}>
      <div className="p-4 space-y-4">
        <FormInput label="Nom de la tenue" value={form.nom} onChange={v => setForm(f => ({...f, nom: v}))} placeholder="Ex: Tenue bureau lundi" autoFocus={!editingOutfit} />
        <div>
          <label className="block text-[13px] font-medium mb-1.5 px-1" style={{color: iOS.textSecondary}}>
            Pièces ({form.pieces.length})
          </label>
          <div className="grid grid-cols-2 gap-2 max-h-80 overflow-y-auto">
            {items.map(item => {
              const selected = form.pieces.includes(item.id);
              return (
                <button key={item.id} onClick={() => toggle(item.id)}
                  className="p-2.5 rounded-[12px] text-left active:opacity-70 transition-opacity"
                  style={{background: selected ? `${iOS.pink}33` : iOS.surface2, border: selected ? `1.5px solid ${iOS.pink}` : '1.5px solid transparent'}}>
                  <div className="flex items-center gap-2">
                    <Vignette item={item} size="sm" />
                    <div className="flex-1 min-w-0">
                      <div className="text-[11px] uppercase" style={{color: iOS.textSecondary}}>{item.categorie}</div>
                      <div className="text-[13px] font-medium truncate">{item.nom}</div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        <button onClick={save}
          className="w-full py-3.5 rounded-[12px] font-semibold text-[16px] active:opacity-70 transition-opacity disabled:opacity-40"
          disabled={!form.nom.trim() || form.pieces.length === 0}
          style={{background: iOS.pink, color: 'white'}}>
          Sauvegarder
        </button>
      </div>
    </Modal>
  );
});

// ============================================================================
// SETTINGS
// ============================================================================
const SettingsModal = memo(({ open, installPrompt, installer, privacyMode, setPrivacyMode, exportData, importData, onClose }) => {
  const fileRef = useRef(null);
  return (
    <Modal open={open} onClose={onClose} title="Réglages">
      <div className="p-4">
        <ListGroup header="Données">
          <ListRow icon={DownloadCloud} iconBg={iOS.blue} label="Exporter" onClick={exportData} />
          <ListRow icon={Upload} iconBg={iOS.purple} label="Importer" onClick={() => fileRef.current?.click()} />
          <input ref={fileRef} type="file" accept="application/json" className="hidden"
            onChange={e => { if (e.target.files?.[0]) importData(e.target.files[0]); e.target.value = ''; }} />
        </ListGroup>

        <ListGroup header="Confidentialité">
          <button onClick={() => { haptic('light'); setPrivacyMode(!privacyMode); }}
            className="w-full flex items-center gap-3 px-4 py-2.5 active:bg-white/5"
            style={{minHeight: '44px'}}>
            <div className="w-[29px] h-[29px] rounded-[7px] flex items-center justify-center" style={{background: iOS.orange}}>
              {privacyMode ? <EyeOff size={16} color="white" strokeWidth={2.5} /> : <Eye size={16} color="white" strokeWidth={2.5} />}
            </div>
            <span className="flex-1 text-left text-[17px]">Mode confidentiel</span>
            <div className="w-[51px] h-[31px] rounded-full p-0.5 transition-colors" style={{background: privacyMode ? iOS.green : iOS.surface3}}>
              <div className="w-[27px] h-[27px] rounded-full bg-white transition-transform"
                style={{transform: privacyMode ? 'translateX(20px)' : 'translateX(0)'}}></div>
            </div>
          </button>
        </ListGroup>

        {installPrompt && (
          <ListGroup header="Installation">
            <ListRow icon={Download} iconBg={iOS.green} label="Installer sur iPhone" onClick={installer} />
          </ListGroup>
        )}

        <div className="text-center text-[13px] py-4" style={{color: iOS.textTertiary}}>
          Version 2.0 · Données stockées localement
        </div>
      </div>
    </Modal>
  );
});

// ============================================================================
// ONBOARDING
// ============================================================================
const OnboardingModal = memo(({ open, onClose, onAdd }) => (
  <Modal open={open} onClose={onClose}>
    <div className="p-6 text-center">
      <div className="w-20 h-20 rounded-3xl mx-auto mb-5 flex items-center justify-center" style={{background: `linear-gradient(135deg, ${iOS.blue}, ${iOS.purple})`}}>
        <Shirt size={40} color="white" strokeWidth={1.5} />
      </div>
      <h2 className="text-[28px] font-bold mb-2">Bienvenue</h2>
      <p className="text-[15px] mb-6" style={{color: iOS.textSecondary}}>Ta garde-robe, réinventée.</p>
      <div className="space-y-3 mb-6 text-left">
        {[
          { icon: Shirt, color: iOS.blue, title: 'Catalogue', text: 'Ajoute tes pièces avec photos et détails' },
          { icon: Wand2, color: iOS.purple, title: 'Styliste IA', text: 'Recommandations basées sur ta garde-robe' },
          { icon: Calendar, color: iOS.orange, title: 'Agenda', text: 'Planifie tes tenues et suis ton historique' },
          { icon: BarChart3, color: iOS.green, title: 'Analytics', text: 'Stats détaillées sur ton style' }
        ].map((f, i) => (
          <div key={i} className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-[10px] flex items-center justify-center flex-shrink-0" style={{background: `${f.color}33`}}>
              <f.icon size={18} color={f.color} strokeWidth={2} />
            </div>
            <div>
              <div className="text-[15px] font-semibold">{f.title}</div>
              <div className="text-[13px]" style={{color: iOS.textSecondary}}>{f.text}</div>
            </div>
          </div>
        ))}
      </div>
      <button onClick={onAdd}
        className="w-full py-3.5 rounded-[12px] font-semibold text-[16px] active:opacity-70 transition-opacity"
        style={{background: iOS.blue, color: 'white'}}>
        Ajouter ma première pièce
      </button>
      <button onClick={onClose}
        className="w-full mt-2 py-2 text-[14px]" style={{color: iOS.textSecondary}}>
        Plus tard
      </button>
    </div>
  </Modal>
));

// ============================================================================
// ACTION SHEET PIÈCE (contexte menu)
// ============================================================================
const ItemActionSheet = memo(({ item, onClose, onEdit, onToggleFav, onToggleSale, onDelete }) => {
  if (!item) return null;
  return (
    <ActionSheet open={!!item} onCancel={onClose} title={item.nom} message={`${item.categorie} · ${item.couleur}`}
      actions={[
        { icon: Edit3, label: 'Modifier', onClick: () => onEdit(item) },
        { icon: Star, label: item.favori ? 'Retirer des favoris' : 'Ajouter aux favoris', onClick: () => onToggleFav(item.id) },
        { icon: Droplets, label: item.auSale ? 'Retirer du lavage' : 'Mettre au lavage', onClick: () => onToggleSale(item.id) },
        { icon: Trash2, label: 'Supprimer', destructive: true, onClick: () => onDelete(item) }
      ]} />
  );
});

// ============================================================================
// IMAGE VIEWER
// ============================================================================
const ImageViewer = memo(({ viewingImage, onClose }) => {
  const [idx, setIdx] = useState(0);
  useEffect(() => { setIdx(0); }, [viewingImage?.id]);
  if (!viewingImage) return null;
  const imgs = viewingImage.images?.length ? viewingImage.images : (viewingImage.image ? [viewingImage.image] : []);
  if (!imgs.length) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black" onClick={onClose} style={{animation: 'fadeIn 0.25s'}}>
      <TouchButton onClick={onClose} className="absolute top-[calc(env(safe-area-inset-top)+12px)] right-4 w-10 h-10 rounded-full z-10" style={{background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(20px)'}} ariaLabel="Fermer">
        <X size={18} color="white" />
      </TouchButton>
      <img src={imgs[idx]} alt="" className="max-w-full max-h-full object-contain" onClick={e => e.stopPropagation()} />
      {imgs.length > 1 && (
        <>
          <TouchButton onClick={(e) => { e.stopPropagation(); setIdx((idx - 1 + imgs.length) % imgs.length); }}
            className="absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full" style={{background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(20px)'}} ariaLabel="Précédent">
            <ChevronLeft size={20} color="white" />
          </TouchButton>
          <TouchButton onClick={(e) => { e.stopPropagation(); setIdx((idx + 1) % imgs.length); }}
            className="absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full" style={{background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(20px)'}} ariaLabel="Suivant">
            <ChevronRight size={20} color="white" />
          </TouchButton>
        </>
      )}
      <div className="absolute bottom-[calc(env(safe-area-inset-bottom)+20px)] left-0 right-0 text-center text-white px-4">
        <div className="text-[17px] font-semibold">{viewingImage.nom}</div>
        <div className="text-[13px] opacity-70 mt-0.5 capitalize">
          {viewingImage.categorie} · {viewingImage.couleur}{imgs.length > 1 && ` · ${idx+1}/${imgs.length}`}
        </div>
      </div>
    </div>
  );
});
