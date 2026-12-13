import type { FileNode } from '../engine/types';
import type { IconName } from './icons';

/** The icon a file shows in File Manager, the Start menu and on the desktop. */
export function fileGlyph(f: Pick<FileNode, 'kind' | 'name' | 'id'>): IconName {
  if (f.id === 'home') return 'home';
  if (f.id === 'trash') return 'trash';
  switch (f.kind) {
    case 'folder': return 'folder';
    case 'resume': return 'fileResume';
    case 'payslip':
    case 'receipt': return 'filePayslip';
    case 'cert': return 'fileCert';
    case 'image': return 'fileImage';
    case 'audio': return 'fileAudio';
    case 'sheet': return 'fileGrid';
    case 'exe': return 'software';
    case 'zip': return 'storage';
    case 'pdf': return 'fileGeneric';
    default:
      return /\.(js|ts|py|html|css|json|code)$/i.test(f.name) ? 'fileCode' : 'fileText';
  }
}
