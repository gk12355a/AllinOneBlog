import React, { useState, useEffect } from 'react';
import { Award, ExternalLink, FileText, CheckCircle, Calendar, Shield, Sparkles, X, ZoomIn } from 'lucide-react';
import { contentApi } from '../../services/api';
import { useApp } from '../../contexts/AppContext';

export default function Certificates() {
  const { t } = useApp();
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCert, setSelectedCert] = useState(null);

  useEffect(() => {
    fetchCertificates();
  }, []);

  const fetchCertificates = async () => {
    try {
      setLoading(true);
      const res = await contentApi.getCertificates();
      if (res.success) {
        setCertificates(res.data);
      }
    } catch (err) {
      console.error('Failed to load certificates:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto py-10 space-y-8 font-mono animate-fade-in">
      {/* Terminal Header Section */}
      <div className="space-y-2 border-b border-zinc-300 dark:border-[#292e42] pb-6">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-zinc-100 dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] text-xs">
          <span className="text-emerald-700 dark:text-[#9ece6a] font-bold">$</span>
          <span className="text-blue-700 dark:text-[#7aa2f7] font-semibold">gpg --verify ~/certs/*</span>
          <span className="text-zinc-500 dark:text-[#828bb8]">[{certificates.length}]</span>
        </div>

        <div className="pt-1">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm text-[11px] font-bold bg-blue-50 dark:bg-[#7aa2f7]/15 text-blue-700 dark:text-[#7aa2f7] border border-blue-300 dark:border-[#7aa2f7]/40">
            <Award className="w-3 h-3" />
            <span>[{t('certificates_page.badge')}]</span>
          </span>
        </div>

        <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-[#c0caf5]">
          {t('certificates_page.title')}
        </h1>
        <p className="text-zinc-600 dark:text-[#828bb8] text-xs sm:text-sm leading-relaxed max-w-3xl">
          {t('certificates_page.subtitle')}
        </p>
      </div>

      {/* Grid of Certificates */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-80 rounded bg-zinc-200 dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] animate-pulse" />
          ))}
        </div>
      ) : certificates.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-[#24283b] rounded border border-dashed border-zinc-300 dark:border-[#292e42]">
          <Award className="w-10 h-10 text-zinc-400 dark:text-[#828bb8] stroke-1 mx-auto mb-3" />
          <p className="text-xs sm:text-sm font-bold text-zinc-700 dark:text-[#c0caf5]">
            <span className="text-amber-700 dark:text-[#e0af68] mr-1.5">[empty]</span>
            {t('certificates_page.empty')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {certificates.map((cert) => {
            const isFeatured = cert.credential_id === 'LF-f5jrh502j1';
            return (
              <div
                key={cert.id}
                className={`group relative flex flex-col justify-between bg-white dark:bg-[#24283b] rounded border transition-colors overflow-hidden ${
                  isFeatured
                    ? 'border-blue-600 dark:border-[#7aa2f7]'
                    : 'border-zinc-300 dark:border-[#292e42] hover:border-blue-600 dark:hover:border-[#7aa2f7]'
                }`}
              >
                {/* Top Badge for Notable / CKA */}
                {isFeatured && (
                  <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-bold bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26] border border-blue-700 dark:border-[#7aa2f7]">
                    <Sparkles className="w-3 h-3" />
                    <span>[{t('certificates_page.top_credential')}]</span>
                  </div>
                )}

                <div>
                  {/* Certificate Preview Image */}
                  {cert.image_url ? (
                    <div
                      onClick={() => setSelectedCert(cert)}
                      className="relative h-48 w-full bg-zinc-100 dark:bg-[#1a1b26] border-b border-zinc-300 dark:border-[#292e42] overflow-hidden cursor-pointer group/img"
                    >
                      <img
                        src={cert.image_url}
                        alt={cert.title}
                        className="w-full h-full object-cover object-top transition-opacity duration-300 group-hover/img:opacity-85"
                      />
                      <div className="absolute inset-0 bg-[#1a1b26]/70 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center gap-2 text-[#c0caf5] text-xs font-bold">
                        <ZoomIn className="w-4 h-4 text-[#7aa2f7]" />
                        <span>$ {t('certificates_page.view_details')}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="h-32 w-full bg-zinc-100 dark:bg-[#1e202f] flex items-center justify-center border-b border-zinc-300 dark:border-[#292e42]">
                      <div className="w-12 h-12 rounded bg-blue-50 dark:bg-[#1a1b26] border border-blue-300 dark:border-[#7aa2f7]/40 text-blue-600 dark:text-[#7aa2f7] flex items-center justify-center">
                        <Shield className="w-6 h-6" />
                      </div>
                    </div>
                  )}

                  {/* Body Content */}
                  <div className="p-5">
                    <div className="flex items-center gap-1.5 text-xs text-blue-700 dark:text-[#7aa2f7] font-bold mb-1.5">
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-[#9ece6a] shrink-0" />
                      <span className="truncate">{cert.issuer}</span>
                    </div>

                    <h3 className="font-bold text-sm sm:text-base text-zinc-900 dark:text-[#c0caf5] leading-snug group-hover:text-blue-600 dark:group-hover:text-[#7aa2f7] transition-colors">
                      {cert.title}
                    </h3>

                    {cert.description && (
                      <p className="mt-2 text-xs text-zinc-600 dark:text-[#828bb8] line-clamp-3 leading-relaxed">
                        {cert.description}
                      </p>
                    )}

                    {/* Metadata: Date & ID */}
                    <div className="mt-4 pt-3 border-t border-dashed border-zinc-300 dark:border-[#292e42] flex flex-wrap items-center justify-between text-[11px] text-zinc-500 dark:text-[#828bb8] gap-2">
                      {cert.issue_date && (
                        <div className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>{cert.issue_date}</span>
                        </div>
                      )}
                      {cert.credential_id && (
                        <span className="text-[11px] bg-zinc-100 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] px-1.5 py-0.5 rounded-sm text-zinc-700 dark:text-[#e0af68]">
                          ID:{cert.credential_id}
                        </span>
                      )}
                    </div>

                    {/* Skills Tags */}
                    {cert.skills && cert.skills.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {cert.skills.map((skill, idx) => (
                          <span
                            key={idx}
                            className="text-[10px] font-medium px-2 py-0.5 rounded-sm bg-zinc-100 dark:bg-[#1a1b26] text-zinc-700 dark:text-[#bb9af7] border border-zinc-300 dark:border-[#292e42]"
                          >
                            [{skill}]
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer Action Links */}
                <div className="p-4 pt-0 flex items-center gap-2">
                  {cert.credential_url && (
                    <a
                      href={cert.credential_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded bg-blue-50 dark:bg-[#7aa2f7]/15 text-blue-700 dark:text-[#7aa2f7] border border-blue-300 dark:border-[#7aa2f7]/40 hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{t('certificates_page.verify_online')}</span>
                    </a>
                  )}

                  {cert.pdf_url && (
                    <a
                      href={cert.pdf_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded bg-zinc-100 dark:bg-[#1a1b26] text-zinc-700 dark:text-[#c0caf5] border border-zinc-300 dark:border-[#292e42] hover:border-rose-500 dark:hover:border-[#f7768e] transition-colors"
                      title={t('certificates_page.open_pdf_title')}
                    >
                      <FileText className="w-3.5 h-3.5 text-rose-600 dark:text-[#f7768e]" />
                      <span>PDF</span>
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox Modal for Certificate Preview */}
      {selectedCert && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setSelectedCert(null)}
        >
          <div
            className="relative max-w-4xl w-full bg-white dark:bg-[#24283b] rounded overflow-hidden border border-zinc-300 dark:border-[#7aa2f7]/60"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-4 py-3 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42]">
              <div className="min-w-0 pr-3">
                <h3 className="font-bold text-sm sm:text-base text-zinc-900 dark:text-[#c0caf5] truncate">
                  {selectedCert.title}
                </h3>
                <p className="text-[11px] text-zinc-500 dark:text-[#828bb8]">
                  {selectedCert.issuer} | ID: {selectedCert.credential_id}
                </p>
              </div>
              <button
                onClick={() => setSelectedCert(null)}
                className="p-1.5 rounded text-zinc-500 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5] border border-transparent hover:border-zinc-300 dark:hover:border-[#292e42] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Image Display */}
            <div className="p-4 bg-[#1a1b26] flex items-center justify-center max-h-[70vh] overflow-auto">
              <img
                src={selectedCert.image_url}
                alt={selectedCert.title}
                className="max-h-[65vh] w-auto object-contain rounded border border-[#292e42]"
              />
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-zinc-100 dark:bg-[#1e202f] flex flex-wrap items-center justify-between gap-3 border-t border-zinc-300 dark:border-[#292e42] text-xs">
              <span className="text-zinc-600 dark:text-[#828bb8]">
                {t('certificates_page.issued_date')} {selectedCert.issue_date || 'N/A'}
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {selectedCert.credential_url && (
                  <a
                    href={selectedCert.credential_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26] rounded hover:opacity-90 transition-opacity font-bold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{t('certificates_page.verify_at')} {selectedCert.issuer}</span>
                  </a>
                )}
                {selectedCert.pdf_url && (
                  <a
                    href={selectedCert.pdf_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-[#1a1b26] text-zinc-800 dark:text-[#c0caf5] border border-zinc-300 dark:border-[#292e42] rounded hover:border-rose-500 dark:hover:border-[#f7768e] transition-colors font-bold"
                  >
                    <FileText className="w-3.5 h-3.5 text-rose-600 dark:text-[#f7768e]" />
                    <span>{t('certificates_page.download_pdf')}</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
