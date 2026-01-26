import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getSiteUrl() {
  let url =
    typeof window !== 'undefined'
      ? window.location.origin
      : (process.env.NEXT_PUBLIC_SITE_URL ?? process.env.SITE_URL ?? 'https://ieltsprep.digital');

  url = url.replace(/\/$/, '');
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  return url;
}
