import React, { useEffect, useRef, useState } from 'react';
import { Download, FileText, Image as ImageIcon, Loader2 } from 'lucide-react';

interface DownloadMenuProps {
  onDownloadPdf: () => Promise<void> | void;
  onDownloadJpeg: () => Promise<void> | void;
  language: string;
  className?: string;
  buttonStyle?: React.CSSProperties;
  iconSize?: number;
  title?: string;
}

export const DownloadMenu: React.FC<DownloadMenuProps> = ({
  onDownloadPdf,
  onDownloadJpeg,
  language,
  className = 'btn-icon action-download',
  buttonStyle,
  iconSize = 24,
  title,
}) => {
  const [open, setOpen] = useState(false);
  const [busyFormat, setBusyFormat] = useState<'pdf' | 'jpeg' | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleSelect = async (format: 'pdf' | 'jpeg') => {
    setOpen(false);
    setBusyFormat(format);
    try {
      if (format === 'pdf') {
        await onDownloadPdf();
      } else {
        await onDownloadJpeg();
      }
    } finally {
      setBusyFormat(null);
    }
  };

  const buttonTitle =
    title ||
    (language === 'bn'
      ? 'ডাউনলোড (PDF / JPEG)'
      : 'Download (PDF / JPEG)');

  return (
    <div
      ref={containerRef}
      data-html2canvas-ignore
      style={{ position: 'relative', display: 'inline-flex' }}
    >
      <button
        type="button"
        className={className}
        style={buttonStyle}
        onClick={(e) => {
          e.stopPropagation();
          if (busyFormat) return;
          setOpen((prev) => !prev);
        }}
        disabled={Boolean(busyFormat)}
        title={buttonTitle}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        {busyFormat ? (
          <Loader2 size={iconSize} style={{ animation: 'spin 1s linear infinite' }} />
        ) : (
          <Download size={iconSize} />
        )}
      </button>

      {open && (
        <div
          role="menu"
          data-html2canvas-ignore
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            right: 0,
            minWidth: '175px',
            backgroundColor: '#0d2b1c',
            border: '1px solid rgba(114, 190, 68, 0.45)',
            borderRadius: '10px',
            boxShadow: '0 10px 28px rgba(0, 0, 0, 0.5)',
            padding: '6px',
            zIndex: 1000,
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
          }}
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => handleSelect('pdf')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              width: '100%',
              padding: '9px 12px',
              border: 'none',
              borderRadius: '7px',
              backgroundColor: 'transparent',
              color: '#f1f5f9',
              fontSize: '0.9rem',
              fontWeight: 500,
              cursor: 'pointer',
              textAlign: 'left',
              transition: 'background-color 0.15s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'rgba(114, 190, 68, 0.2)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            <FileText size={17} style={{ color: '#f87171', flexShrink: 0 }} />
            <span>{language === 'bn' ? 'PDF ডাউনলোড' : 'Download PDF'}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => handleSelect('jpeg')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              width: '100%',
              padding: '9px 12px',
              border: 'none',
              borderRadius: '7px',
              backgroundColor: 'transparent',
              color: '#f1f5f9',
              fontSize: '0.9rem',
              fontWeight: 500,
              cursor: 'pointer',
              textAlign: 'left',
              transition: 'background-color 0.15s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'rgba(114, 190, 68, 0.2)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            <ImageIcon size={17} style={{ color: '#72be44', flexShrink: 0 }} />
            <span>{language === 'bn' ? 'JPEG ডাউনলোড' : 'Download JPEG'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
