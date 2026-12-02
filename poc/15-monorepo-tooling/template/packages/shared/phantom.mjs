// rxjs is declared by apps/server only: a strict layout must refuse this import.
import('rxjs').then(() => console.log('PHANTOM_RESOLVED'), (e) => console.log('PHANTOM_BLOCKED', e.code ?? e.message));
