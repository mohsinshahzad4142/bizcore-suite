import React from 'react';
import {
  Building2,
  Calculator,
  FileSpreadsheet,
  ImagePlus,
  Package,
  Receipt,
} from 'lucide-react';
import { ModuleDefinition } from '../types/bizcore';

export const ModuleIcon: React.FC<{
  name: ModuleDefinition['iconName'];
  className?: string;
}> = ({ name, className = 'w-4 h-4' }) => {
  switch (name) {
    case 'Package':
      return <Package className={className} aria-hidden="true" />;
    case 'Receipt':
      return <Receipt className={className} aria-hidden="true" />;
    case 'FileSpreadsheet':
      return <FileSpreadsheet className={className} aria-hidden="true" />;
    case 'Calculator':
      return <Calculator className={className} aria-hidden="true" />;
    case 'ImagePlus':
      return <ImagePlus className={className} aria-hidden="true" />;
    default:
      return <Package className={className} aria-hidden="true" />;
  }
};

export const BrandLogoMark: React.FC<{
  logoDataUrl: string | null;
  businessName: string;
  sizeClass?: string;
}> = ({ logoDataUrl, businessName, sizeClass = 'w-8 h-8' }) => {
  const [imgFailed, setImgFailed] = React.useState(false);

  React.useEffect(() => {
    setImgFailed(false);
  }, [logoDataUrl]);

  if (logoDataUrl && !imgFailed) {
    return (
      <div
        className={`${sizeClass} shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 flex items-center justify-center`}
      >
        <img
          src={logoDataUrl}
          alt={`${businessName} logo`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-contain p-0.5"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} shrink-0 rounded-lg flex items-center justify-center font-display font-bold text-sm`}
      style={{
        backgroundColor: 'var(--brand-accent)',
        color: 'var(--brand-accent-contrast)',
      }}
      aria-hidden="true"
    >
      {businessName.trim() ? (
        businessName.trim().slice(0, 2).toUpperCase()
      ) : (
        <Building2 className="w-4 h-4" />
      )}
    </div>
  );
};
