import { useRef, useState } from 'react';
import { useStore } from '../store/AppStore';
import { useMaterials } from '../store/materials';
import { createId } from '../lib/id';
import {
  Add,
  Chip,
  Icon,
  Panel,
  Pill,
  Progress,
  LIBRARY_NAV,
  SectionNav,
  type Tone,
} from '../reference/Reference';

const FOLDERS = [
  { name: 'Operating Systems', count: 6, selected: true },
  { name: 'DBMS', count: 4 },
  { name: 'Networks', count: 3 },
  { name: 'Data Structures', count: 3 },
  { name: 'Past papers', count: 2 },
];

const FILES = [
  {
    name: 'Module 3 notes.pdf',
    type: 'Notes',
    tone: 'lo' as Tone,
    size: '2.1 MB',
    icon: 'file' as const,
    studied: true,
    selected: true,
  },
  {
    name: 'Scheduling slides.pdf',
    type: 'Slides',
    tone: 'lo' as Tone,
    size: '4.8 MB',
    icon: 'file' as const,
  },
  {
    name: 'Deadlocks explained · YouTube',
    type: 'Video',
    tone: 'am' as Tone,
    size: 'Link',
    icon: 'link' as const,
  },
  {
    name: 'Lab manual · Drive',
    type: 'Lab',
    tone: 'lo' as Tone,
    size: 'Link',
    icon: 'link' as const,
  },
  {
    name: '2024 question paper.pdf',
    type: 'Past paper',
    tone: 'am' as Tone,
    size: '0.6 MB',
    icon: 'file' as const,
  },
];

export function MaterialsPage() {
  const { studyResources, toast } = useStore();
  const materials = useMaterials();
  const fileRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [addingLink, setAddingLink] = useState(false);
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [studied, setStudied] = useState<Record<string, boolean>>({ 'Module 3 notes.pdf': true });

  const upload = async (file?: File) => {
    if (!file) return;
    try {
      let subjectId = materials.metadata.subjects[0]?.id;
      if (!subjectId) subjectId = materials.addSubject('General').id;
      await materials.addFile(file, subjectId, null);
      toast({ message: `${file.name} added to this device`, tone: 'success' });
    } catch (error) {
      toast({
        message: error instanceof Error ? error.message : 'Upload failed',
        tone: 'danger',
      });
    }
  };

  const addLink = () => {
    if (!linkTitle.trim() || !linkUrl.trim()) return;
    const now = new Date().toISOString();
    studyResources.add({
      id: createId(),
      title: linkTitle.trim(),
      url: linkUrl.trim(),
      description: '',
      subject: '',
      category: 'link',
      tags: [],
      createdAt: now,
      updatedAt: now,
    });
    setLinkTitle('');
    setLinkUrl('');
    setAddingLink(false);
    toast({ message: 'Link added', tone: 'success' });
  };

  return (
    <>
      <SectionNav items={LIBRARY_NAV} active="/materials" />
      <div className="wh">
        <div>
          <div className="eb">18 items · 42 MB on this device</div>
          <h2 className="t">Study materials</h2>
        </div>
        <span className="sp" />
        <Pill dark onClick={() => setAddingLink((open) => !open)}>
          Add link
        </Pill>
        <Add label="Upload" onClick={() => fileRef.current?.click()} />
        <input
          ref={fileRef}
          className="sr-only"
          type="file"
          accept=".pdf,.txt,.md,.docx"
          aria-label="Upload study material"
          onChange={(event) => {
            void upload(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </div>

      {addingLink && (
        <div className="dr">
          <div style={{ flex: 1, maxWidth: 280 }}>
            <input
              aria-label="Link title"
              placeholder="Title"
              value={linkTitle}
              onChange={(event) => setLinkTitle(event.target.value)}
              style={{ margin: 0, borderRadius: 999 }}
            />
          </div>
          <div style={{ flex: 1, maxWidth: 340 }}>
            <input
              aria-label="Link URL"
              placeholder="https://…"
              value={linkUrl}
              onChange={(event) => setLinkUrl(event.target.value)}
              style={{ margin: 0, borderRadius: 999 }}
            />
          </div>
          <Pill onClick={addLink}>Add link</Pill>
        </div>
      )}

      <div className="dr" style={{ marginTop: 0 }}>
        <div style={{ flex: 1, maxWidth: 340 }}>
          <input
            aria-label="Search materials"
            placeholder="Search files and links…"
            style={{ margin: 0, borderRadius: 999 }}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <span className="eb">Storage</span>
        <Progress percent={20} style={{ width: 160, margin: 0 }} />
        <span className="eb">Large files: link from Drive</span>
      </div>

      <div className="cols a3" style={{ marginTop: 0 }}>
        <Panel style={{ margin: 0 }}>
          <h3>Folders</h3>
          {FOLDERS.map((folder) => (
            <div
              className="rw c"
              key={folder.name}
              style={folder.selected ? { outline: '1px solid #ffb02e' } : undefined}
            >
              <Icon name="folder" />
              <span className="g1">{folder.name}</span>
              <span className="eb">{folder.count}</span>
            </div>
          ))}
        </Panel>

        <Panel style={{ margin: 0 }}>
          <h3>Operating Systems</h3>
          <div className="dz">Drop files here or choose from device</div>
          {FILES.filter((file) => file.name.toLowerCase().includes(search.toLowerCase())).map(
            (file) => (
              <div
                className="rw c"
                key={file.name}
                style={file.selected ? { outline: '1px solid #ffb02e' } : undefined}
              >
                <input
                  type="checkbox"
                  aria-label={`Studied ${file.name}`}
                  checked={studied[file.name] ?? false}
                  onChange={(event) =>
                    setStudied((state) => ({ ...state, [file.name]: event.target.checked }))
                  }
                />
                <Icon name={file.icon} />
                <span className="g1">{file.name}</span>
                <Chip tone={file.tone}>{file.type}</Chip>
                <span className="eb">{file.size}</span>
              </div>
            ),
          )}
          {materials.metadata.files.map((file) => (
            <div className="rw c" key={file.id}>
              <Icon name="file" />
              <span className="g1">{file.name}</span>
              <Chip tone="lo">Uploaded</Chip>
              <span className="eb">{Math.round(file.sizeBytes / 1024)} KB</span>
            </div>
          ))}
        </Panel>

        <Panel style={{ margin: 0 }}>
          <h3>Module 3 notes.pdf</h3>
          <div className="pdf" style={{ marginTop: 12 }}>
            <i style={{ width: '60%', height: 12, background: '#8a8880' }} />
            <i />
            <i />
            <i style={{ width: '80%' }} />
            <i />
            <i style={{ width: '55%' }} />
            <i />
            <i style={{ width: '70%' }} />
          </div>
          <p className="eb" style={{ marginTop: 12 }}>
            Page 1 of 12 · marked studied
          </p>
          <p>
            <Pill dark small>
              Open
            </Pill>{' '}
            <Pill dark small>
              Move
            </Pill>{' '}
            <Pill dark small>
              Rename
            </Pill>
          </p>
        </Panel>
      </div>
    </>
  );
}
