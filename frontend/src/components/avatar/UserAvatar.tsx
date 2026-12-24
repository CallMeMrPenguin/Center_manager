import React, { useMemo } from 'react';
import { createAvatar } from '@dicebear/core';
import { lorelei, thumbs } from '@dicebear/collection';

export type AvatarVariant = 'portrait' | 'playful';

interface UserAvatarProps {
  seed: string | number;
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  variant?: AvatarVariant;
  rounded?: 'full' | 'xl' | 'lg';
  className?: string;
}

const PASTEL_BACKGROUNDS = ['eff6ff', 'ecfdf5', 'f5f3ff', 'fffbeb', 'fdf2f8', 'f0f9ff'];

const avatarUriCache = new Map<string, string>();

export function getUserAvatarDataUri(seed: string | number, variant: AvatarVariant = 'portrait'): string {
  const normalizedSeed = String(seed || 'center-user').trim().toLowerCase() || 'center-user';
  const cacheKey = `${variant}:${normalizedSeed}`;
  const cached = avatarUriCache.get(cacheKey);
  if (cached) return cached;

  const style: any = variant === 'playful' ? thumbs : lorelei;
  const svg = createAvatar(style, {
    seed: normalizedSeed,
    size: 96,
    radius: 0,
    backgroundColor: PASTEL_BACKGROUNDS,
  }).toString();

  const uri = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  if (avatarUriCache.size > 600) {
    const firstKey = avatarUriCache.keys().next().value;
    if (firstKey) avatarUriCache.delete(firstKey);
  }
  avatarUriCache.set(cacheKey, uri);
  return uri;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  xs: 'w-7 h-7',
  sm: 'w-8 h-8',
  md: 'w-9 h-9',
  lg: 'w-11 h-11',
  xl: 'w-12 h-12',
};

const RADIUS_CLASSES: Record<NonNullable<UserAvatarProps['rounded']>, string> = {
  full: 'rounded-full',
  xl: 'rounded-xl',
  lg: 'rounded-lg',
};

export const UserAvatar: React.FC<UserAvatarProps> = React.memo(
  ({ seed, name = 'Avatar', size = 'sm', variant = 'portrait', rounded = 'xl', className = '' }) => {
    const src = useMemo(() => getUserAvatarDataUri(seed, variant), [seed, variant]);

    return (
      <div
        className={`${SIZE_CLASSES[size]} ${RADIUS_CLASSES[rounded]} overflow-hidden bg-slate-100 shrink-0 shadow-2xs select-none ${className}`}
      >
        <img
          src={src}
          alt={name}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover block"
        />
      </div>
    );
  }
);

UserAvatar.displayName = 'UserAvatar';
export default UserAvatar;
