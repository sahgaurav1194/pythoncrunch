// Part badges: one emoji per part of a course, shared by Story mode chapters and the part cards on course homes.
export const BADGES = ['🌱', '🔦', '🧩', '🛠️', '🐛', '🚀', '🧠', '📦', '🔍', '⚡', '🏗️', '🎯', '🧪', '🗝️', '🛰️', '🏆'];
export const badge = (i: number) => BADGES[i % BADGES.length];
