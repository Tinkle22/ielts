import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getSiteUrl() {
  let url = process.env.NEXT_PUBLIC_SITE_URL ?? 
    (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');
    
  // Ensure no trailing slash
  url = url.replace(/\/$/, '');
  return url;
}
