import { createRoot } from 'react-dom/client';
import './style.css';
import { SiteFooter } from './site-footer';
import { SiteNav } from './site-nav';

// the order page's own text is written by order.ts; its navbar and footer are the site's, mounted here
const nav = document.getElementById('site-nav');
const footer = document.getElementById('site-footer');
if (!nav || !footer) throw new Error('Missing the order page navbar or footer');
createRoot(nav).render(<SiteNav />);
createRoot(footer).render(<SiteFooter />);
