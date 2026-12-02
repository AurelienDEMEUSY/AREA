// Deliberately broken fixture: each line tagged SEED:<id> must be reported by a linter.
import { useState } from 'react';

async function fetchUser(): Promise<{ name: string }> {
  return Promise.resolve({ name: 'ada' });
}

export function triggerSave(): void {
  fetchUser(); // SEED:floating
}

export function label(): string {
  if (fetchUser()) { // SEED:misused
    return 'yes';
  }
  return 'no';
}

export function total(a: number): number {
  const unusedValue = a * 2; // SEED:unused
  return a;
}

export function Counter({ show }: { show: boolean }) {
  if (show) {
    useState(0); // SEED:hooks
  }
  return <p>counter</p>;
}

export function Logo() {
  return <img src="/logo.png" />; // SEED:img-alt
}

export function Clickable({ onHit }: { onHit: () => void }) {
  return <div onClick={onHit}>go</div>; // SEED:div-click
}
