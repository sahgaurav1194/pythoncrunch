// Interview Questions section data, from src/generated/interview/all.json (written by scripts/interview.py).
import all from '../generated/interview/all.json';
import { course } from '../courses';

export interface IQ { id: string; q: string; level: string; round: string; hint: string; seen: string[]; answer: string; lesson: { href: string; title: string } | null; quiz: { q: string; options: string[]; correct: number } }
export interface Role { key: string; slug: string; name: string; course: string; blurb: string; sources: { code: string; name: string; url: string }[]; questions: IQ[] }

export const ROLES = all as Role[];
export const roleColor = (r: Role) => course(r.course)?.color ?? 'var(--panel)';
export const roleCourse = (r: Role) => course(r.course);
