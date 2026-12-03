import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/context/AppContext';
import {
  CertificateCanvas,
  CertificateCanvasHandle,
} from '@/components/CertificateCanvas';
import { ConfirmModal } from '@/components/ConfirmModal';
import { DriveUploadModal } from '@/components/DriveUploadModal';
import { UI_FONTS } from '@/constants/theme';
import {
  createAndShareBatchZip,
  exportCertificatePdf,
  sanitizeFilename,
  savePngToGallery,
  sharePngBase64,
} from '@/services/exportService';
import {
  authenticateGoogleDrive,
  DriveAuthExpiredError,
  getFreshDriveAccessToken,
  getOrCreateDriveFolder,
  uploadBase64PngToDrive,
} from '@/services/driveService';
import { CertificateProject } from '@/types/certificate';

function waitNextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      setTimeout(resolve, 90);
    });
  });
}

function formatDate(ts: number): string {
  try {
    return new Date(ts).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Saved';
  }
}

export default function WorkspaceScreen() {
  const router = useRouter();
  const {
    palette,
    projects,
    activeProjectId,
    setActiveProjectId,
    loadProjectIntoDraft,
    deleteProject,
    resetDraft,
    settings,
    driveToken,
    driveUser,
    setDriveSession,
    clearDriveSession,
    showToast,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [recipientIndex, setRecipientIndex] = useState(0);
  const [confirmDeleteProject, setConfirmDeleteProject] =
    useState<CertificateProject | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [zipProgress, setZipProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);

  // Google Drive modal state
  const [driveModalVisible, setDriveModalVisible] = useState(false);
  const [driveConnecting, setDriveConnecting] = useState(false);
  const [driveUploading, setDriveUploading] = useState(false);
  const [driveProgress, setDriveProgress] = useState({
    current: 0,
    total: 0,
    status: '',
  });

  // Override name during sequential batch capture (ZIP / Drive)
  const [capturingRecipientName, setCapturingRecipientName] = useState<
    string | null
  >(null);

  const canvasRef = useRef<CertificateCanvasHandle | null>(null);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || null,
    [projects, activeProjectId]
  );

  useEffect(() => {
    setRecipientIndex(0);
  }, [activeProjectId]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.recipients.some((r) => r.toLowerCase().includes(q))
    );
  }, [projects, searchQuery]);

  const currentRecipient =
    capturingRecipientName ||
    activeProject?.recipients[recipientIndex] ||
    activeProject?.recipients[0] ||
    'Recipient';

  const handleOpenEdit = (project: CertificateProject) => {
    Haptics.selectionAsync().catch(() => {});
    loadProjectIntoDraft(project);
    router.push('/(tabs)/studio');
  };

  const handleSaveSinglePng = async () => {
    if (!activeProject || !canvasRef.current) return;
    setBusyAction('save_png');
    try {
      const base64 = await canvasRef.current.captureBase64();
      await savePngToGallery(base64, currentRecipient);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
      showToast('Certificate saved to Photos.', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Could not save image.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleShareSinglePng = async () => {
    if (!activeProject || !canvasRef.current) return;
    setBusyAction('share_png');
    try {
      const base64 = await canvasRef.current.captureBase64();
      await sharePngBase64(base64, currentRecipient);
    } catch (err: any) {
      showToast(err?.message || 'Could not share certificate.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportPdf = async () => {
    if (!activeProject || !canvasRef.current) return;
    setBusyAction('pdf');
    try {
      const base64 = await canvasRef.current.captureBase64();
      await exportCertificatePdf(
        base64,
        currentRecipient,
        activeProject.templateAspectRatio
      );
      showToast('PDF ready to share or print.', 'success');
    } catch (err: any) {
      showToast(err?.message || 'PDF export failed.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportBatchZip = async () => {
    if (!activeProject || !canvasRef.current) return;
    setBusyAction('zip');
    const total = activeProject.recipients.length;
    setZipProgress({ current: 0, total });

    try {
      const entries: Array<{ filename: string; base64Png: string }> = [];

      for (let i = 0; i < total; i++) {
        const name = activeProject.recipients[i];
        setCapturingRecipientName(name);
        setZipProgress({ current: i + 1, total });
        await waitNextFrame();
        const base64Png = await canvasRef.current.captureBase64();
        entries.push({
          filename: `${String(i + 1).padStart(2, '0')}_${sanitizeFilename(
            name
          )}.png`,
          base64Png,
        });
      }

      setCapturingRecipientName(null);
      await createAndShareBatchZip(entries, activeProject.name);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
      showToast(`Exported ${total} certificates in ZIP.`, 'success');
    } catch (err: any) {
      setCapturingRecipientName(null);
      showToast(err?.message || 'Batch ZIP export failed.', 'error');
    } finally {
      setZipProgress(null);
      setBusyAction(null);
    }
  };

  const handleDriveBatchUpload = async (folderName: string) => {
    if (!activeProject || !canvasRef.current || !driveToken) return;
    setDriveUploading(true);
    const total = activeProject.recipients.length;
    setDriveProgress({
      current: 0,
      total,
      status: `Preparing "${folderName}" in Google Drive...`,
    });

    try {
      const activeToken = await getFreshDriveAccessToken(driveToken);
      if (activeToken !== driveToken && driveUser) {
        await setDriveSession(activeToken, driveUser);
      }

      const folderId = await getOrCreateDriveFolder(folderName, activeToken);

      for (let i = 0; i < total; i++) {
        const name = activeProject.recipients[i];
        setCapturingRecipientName(name);
        setDriveProgress({
          current: i + 1,
          total,
          status: `Rendering & uploading ${name}...`,
        });
        await waitNextFrame();
        const base64Png = await canvasRef.current.captureBase64();
        await uploadBase64PngToDrive({
          filename: `${sanitizeFilename(name)}_certificate.png`,
          base64Png,
          folderId,
          token: activeToken,
        });
      }

      setCapturingRecipientName(null);
      setDriveUploading(false);
      setDriveModalVisible(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
      showToast(
        `Uploaded ${total} ${
          total === 1 ? 'certificate' : 'certificates'
        } to "${folderName}".`,
        'success'
      );
    } catch (err: any) {
      setCapturingRecipientName(null);
      setDriveUploading(false);
      if (err instanceof DriveAuthExpiredError) {
        await clearDriveSession();
        setDriveModalVisible(false);
        showToast(
          'Google Drive session expired. Please reconnect in Account.',
          'error'
        );
      } else {
        showToast(err?.message || 'Google Drive upload failed.', 'error');
      }
    }
  };

  // DETAIL VIEW
  if (activeProject) {
    const total = activeProject.recipients.length;
    return (
      <SafeAreaView
        edges={['top']}
        style={[styles.safe, { backgroundColor: palette.bg }]}
      >
        <View style={[styles.detailHeader, { borderBottomColor: palette.border }]}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setActiveProjectId(null);
            }}
            style={[
              styles.backBtn,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
              },
            ]}
          >
            <Ionicons name="chevron-back" size={20} color={palette.text} />
          </Pressable>

          <View style={styles.detailTitleWrap}>
            <Text
              numberOfLines={1}
              style={[styles.detailTitle, { color: palette.text }]}
            >
              {activeProject.name}
            </Text>
            <Text style={[styles.detailMeta, { color: palette.textMuted }]}>
              {total} {total === 1 ? 'recipient' : 'recipients'} ·{' '}
              {formatDate(activeProject.updatedAt)}
            </Text>
          </View>

          <Pressable
            onPress={() => handleOpenEdit(activeProject)}
            style={[
              styles.editBtn,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
              },
            ]}
          >
            <Ionicons name="create-outline" size={18} color={palette.text} />
            <Text style={[styles.editBtnText, { color: palette.text }]}>
              Edit
            </Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.detailScroll}
          showsVerticalScrollIndicator={false}
        >
          {/* High-Res Exportable Certificate Preview */}
          <View
            style={[
              styles.previewCard,
              {
                backgroundColor: palette.surface,
                borderColor: palette.borderStrong,
              },
            ]}
          >
            <CertificateCanvas
              ref={canvasRef}
              templateUri={activeProject.templateUri}
              aspectRatio={activeProject.templateAspectRatio}
              recipientName={currentRecipient}
              typography={activeProject.typography}
              signatures={activeProject.signatures}
              interactive={false}
            />
          </View>

          {/* Recipient Navigator */}
          <View
            style={[
              styles.recipientBar,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
              },
            ]}
          >
            <Pressable
              disabled={recipientIndex <= 0 || Boolean(busyAction)}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setRecipientIndex((i) => Math.max(0, i - 1));
              }}
              style={[
                styles.navArrow,
                {
                  backgroundColor: palette.surfaceMuted,
                  opacity: recipientIndex <= 0 ? 0.4 : 1,
                },
              ]}
            >
              <Ionicons name="chevron-back" size={18} color={palette.text} />
            </Pressable>

            <View style={styles.recipientCenter}>
              <Text
                numberOfLines={1}
                style={[styles.recipientName, { color: palette.text }]}
              >
                {currentRecipient}
              </Text>
              <Text style={[styles.recipientCounter, { color: palette.textMuted }]}>
                Certificate {recipientIndex + 1} of {total}
              </Text>
            </View>

            <Pressable
              disabled={recipientIndex >= total - 1 || Boolean(busyAction)}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setRecipientIndex((i) => Math.min(total - 1, i + 1));
              }}
              style={[
                styles.navArrow,
                {
                  backgroundColor: palette.surfaceMuted,
                  opacity: recipientIndex >= total - 1 ? 0.4 : 1,
                },
              ]}
            >
              <Ionicons name="chevron-forward" size={18} color={palette.text} />
            </Pressable>
          </View>

          {/* Horizontal Recipient Quick Selector */}
          {total > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.recipientChipRow}
            >
              {activeProject.recipients.map((name, idx) => {
                const active = idx === recipientIndex;
                return (
                  <Pressable
                    key={`${name}_${idx}`}
                    disabled={Boolean(busyAction)}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setRecipientIndex(idx);
                    }}
                    style={[
                      styles.recipientChip,
                      {
                        backgroundColor: active
                          ? palette.primaryBg
                          : palette.surface,
                        borderColor: active
                          ? palette.primaryBg
                          : palette.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.recipientChipText,
                        {
                          color: active
                            ? palette.primaryText
                            : palette.textSecondary,
                        },
                      ]}
                    >
                      {name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {/* Individual Certificate Actions */}
          <View
            style={[
              styles.actionSection,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
              },
            ]}
          >
            <Text style={[styles.sectionKicker, { color: palette.textMuted }]}>
              CURRENT CERTIFICATE
            </Text>

            <View style={styles.actionRow}>
              <Pressable
                onPress={handleSaveSinglePng}
                disabled={Boolean(busyAction)}
                style={[
                  styles.actionBtn,
                  { backgroundColor: palette.primaryBg },
                ]}
              >
                {busyAction === 'save_png' ? (
                  <ActivityIndicator size="small" color={palette.primaryText} />
                ) : (
                  <Ionicons
                    name="download-outline"
                    size={18}
                    color={palette.primaryText}
                  />
                )}
                <Text
                  style={[styles.actionBtnText, { color: palette.primaryText }]}
                >
                  Save PNG
                </Text>
              </Pressable>

              <Pressable
                onPress={handleShareSinglePng}
                disabled={Boolean(busyAction)}
                style={[
                  styles.actionBtn,
                  {
                    backgroundColor: palette.surfaceElevated,
                    borderColor: palette.borderStrong,
                    borderWidth: 1,
                  },
                ]}
              >
                {busyAction === 'share_png' ? (
                  <ActivityIndicator size="small" color={palette.text} />
                ) : (
                  <Ionicons
                    name="share-outline"
                    size={18}
                    color={palette.text}
                  />
                )}
                <Text style={[styles.actionBtnText, { color: palette.text }]}>
                  Share PNG
                </Text>
              </Pressable>
            </View>

            <Pressable
              onPress={handleExportPdf}
              disabled={Boolean(busyAction)}
              style={[
                styles.fullRowBtn,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
            >
              {busyAction === 'pdf' ? (
                <ActivityIndicator size="small" color={palette.text} />
              ) : (
                <Ionicons
                  name="document-outline"
                  size={19}
                  color={palette.accentText}
                />
              )}
              <Text style={[styles.fullRowText, { color: palette.text }]}>
                Export Print-Ready PDF
              </Text>
            </Pressable>
          </View>

          {/* Batch Delivery Actions */}
          <View
            style={[
              styles.actionSection,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
              },
            ]}
          >
            <Text style={[styles.sectionKicker, { color: palette.textMuted }]}>
              FULL BATCH DELIVERY ({total}{' '}
              {total === 1 ? 'FILE' : 'FILES'})
            </Text>

            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                  () => {}
                );
                setDriveModalVisible(true);
              }}
              disabled={Boolean(busyAction)}
              style={[
                styles.driveBtn,
                {
                  backgroundColor: palette.accentSoft,
                  borderColor: palette.accent,
                },
              ]}
            >
              <Ionicons
                name="cloud-upload-outline"
                size={20}
                color={palette.accentText}
              />
              <Text style={[styles.driveBtnText, { color: palette.accentText }]}>
                Upload Batch to Google Drive
              </Text>
            </Pressable>

            <Pressable
              onPress={handleExportBatchZip}
              disabled={Boolean(busyAction)}
              style={[
                styles.fullRowBtn,
                {
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
            >
              {busyAction === 'zip' ? (
                <ActivityIndicator size="small" color={palette.text} />
              ) : (
                <Ionicons
                  name="archive-outline"
                  size={19}
                  color={palette.text}
                />
              )}
              <Text style={[styles.fullRowText, { color: palette.text }]}>
                {zipProgress
                  ? `Rendering ${zipProgress.current} of ${zipProgress.total}...`
                  : 'Export All as ZIP Archive'}
              </Text>
            </Pressable>
          </View>

          {/* Delete Batch */}
          <Pressable
            onPress={() => setConfirmDeleteProject(activeProject)}
            style={[
              styles.deleteBatchBtn,
              {
                backgroundColor: palette.dangerSoft,
                borderColor: palette.danger,
              },
            ]}
          >
            <Ionicons name="trash-outline" size={18} color={palette.danger} />
            <Text style={[styles.deleteBatchText, { color: palette.danger }]}>
              Delete Batch
            </Text>
          </Pressable>
        </ScrollView>

        <DriveUploadModal
          visible={driveModalVisible}
          palette={palette}
          defaultFolderName={activeProject.name}
          recipientCount={total}
          connectedEmail={driveUser?.email ?? null}
          connectingAuth={driveConnecting}
          uploading={driveUploading}
          progressCurrent={driveProgress.current}
          progressTotal={driveProgress.total}
          statusText={driveProgress.status}
          onStartUpload={handleDriveBatchUpload}
          onConnectAccount={async () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            setDriveConnecting(true);
            try {
              const session = await authenticateGoogleDrive(
                'connect',
                settings.apiBaseUrl
              );
              if (session) {
                await setDriveSession(session.token, session.user);
                Haptics.notificationAsync(
                  Haptics.NotificationFeedbackType.Success
                ).catch(() => {});
                showToast(`Connected to ${session.user.email}`, 'success');
              }
            } catch (err: any) {
              showToast(
                err?.message || 'Could not connect Google Drive.',
                'error'
              );
            } finally {
              setDriveConnecting(false);
            }
          }}
          onSwitchAccount={async () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            setDriveConnecting(true);
            try {
              const session = await authenticateGoogleDrive(
                'switch',
                settings.apiBaseUrl
              );
              if (session) {
                await setDriveSession(session.token, session.user);
                Haptics.notificationAsync(
                  Haptics.NotificationFeedbackType.Success
                ).catch(() => {});
                showToast(`Switched to ${session.user.email}`, 'success');
              }
            } catch (err: any) {
              showToast(
                err?.message || 'Could not switch Google account.',
                'error'
              );
            } finally {
              setDriveConnecting(false);
            }
          }}
          onClose={() => setDriveModalVisible(false)}
        />

        <ConfirmModal
          visible={Boolean(confirmDeleteProject)}
          palette={palette}
          title="Delete Certificate Batch?"
          message={`Remove "${confirmDeleteProject?.name}" and its ${
            confirmDeleteProject?.recipients.length || 0
          } saved recipients from this device? This cannot be undone.`}
          confirmLabel="Delete"
          destructive
          onCancel={() => setConfirmDeleteProject(null)}
          onConfirm={async () => {
            if (confirmDeleteProject) {
              await deleteProject(confirmDeleteProject.id);
              setConfirmDeleteProject(null);
            }
          }}
        />
      </SafeAreaView>
    );
  }

  // BATCH LIST VIEW
  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: palette.bg }]}
    >
      <View style={[styles.listHeader, { borderBottomColor: palette.border }]}>
        <View>
          <Text style={[styles.pageTitle, { color: palette.text }]}>
            Batches
          </Text>
          <Text style={[styles.headerMeta, { color: palette.textMuted }]}>
            {projects.length} saved {projects.length === 1 ? 'batch' : 'batches'}
          </Text>
        </View>

        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            resetDraft();
            router.push('/(tabs)/studio');
          }}
          style={[styles.newBatchBtn, { backgroundColor: palette.primaryBg }]}
        >
          <Ionicons name="add" size={19} color={palette.primaryText} />
          <Text style={[styles.newBatchText, { color: palette.primaryText }]}>
            New
          </Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.listScroll}
        showsVerticalScrollIndicator={false}
      >
        {projects.length > 0 ? (
          <View
            style={[
              styles.searchBox,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
              },
            ]}
          >
            <Ionicons
              name="search-outline"
              size={18}
              color={palette.textMuted}
            />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search batches or recipient names..."
              placeholderTextColor={palette.textMuted}
              style={[styles.searchInput, { color: palette.text }]}
            />
            {searchQuery.length > 0 ? (
              <Pressable onPress={() => setSearchQuery('')} hitSlop={10}>
                <Ionicons
                  name="close-circle"
                  size={18}
                  color={palette.textMuted}
                />
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {filteredProjects.length === 0 ? (
          <View
            style={[
              styles.emptyState,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
              },
            ]}
          >
            <View
              style={[
                styles.emptyCircle,
                { backgroundColor: palette.accentSoft },
              ]}
            >
              <Ionicons
                name="folder-open-outline"
                size={28}
                color={palette.accentText}
              />
            </View>
            <Text style={[styles.emptyTitle, { color: palette.text }]}>
              {projects.length === 0
                ? 'Your Workspace is Empty'
                : 'No Matching Batches'}
            </Text>
            <Text style={[styles.emptySub, { color: palette.textSecondary }]}>
              {projects.length === 0
                ? 'Design a certificate batch in Studio and save it here to export PNGs, PDFs, ZIP archives, or sync to Google Drive.'
                : 'Try searching with another batch title or recipient name.'}
            </Text>
            {projects.length === 0 ? (
              <Pressable
                onPress={() => {
                  resetDraft();
                  router.push('/(tabs)/studio');
                }}
                style={[
                  styles.emptyCta,
                  { backgroundColor: palette.primaryBg },
                ]}
              >
                <Text
                  style={[styles.emptyCtaText, { color: palette.primaryText }]}
                >
                  Create First Batch
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          filteredProjects.map((project) => (
            <Pressable
              key={project.id}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setActiveProjectId(project.id);
              }}
              style={[
                styles.batchCard,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                },
              ]}
            >
              <View style={styles.batchThumbWrap}>
                <CertificateCanvas
                  templateUri={project.templateUri}
                  aspectRatio={project.templateAspectRatio}
                  recipientName={project.recipients[0] || 'Recipient'}
                  typography={project.typography}
                  signatures={project.signatures}
                  interactive={false}
                />
              </View>

              <View style={styles.batchFooter}>
                <View style={{ flex: 1 }}>
                  <Text
                    numberOfLines={1}
                    style={[styles.batchName, { color: palette.text }]}
                  >
                    {project.name}
                  </Text>
                  <Text style={[styles.batchMeta, { color: palette.textMuted }]}>
                    {project.recipients.length}{' '}
                    {project.recipients.length === 1
                      ? 'recipient'
                      : 'recipients'}{' '}
                    · {project.signatures.length}{' '}
                    {project.signatures.length === 1 ? 'sign' : 'signs'} ·{' '}
                    {formatDate(project.updatedAt)}
                  </Text>
                </View>

                <Pressable
                  onPress={() => setConfirmDeleteProject(project)}
                  hitSlop={10}
                  accessibilityLabel={`Delete ${project.name}`}
                  style={[
                    styles.cardDeleteBtn,
                    { backgroundColor: palette.dangerSoft },
                  ]}
                >
                  <Ionicons
                    name="trash-outline"
                    size={18}
                    color={palette.danger}
                  />
                </Pressable>
              </View>
            </Pressable>
          ))
        )}
      </ScrollView>

      <ConfirmModal
        visible={Boolean(confirmDeleteProject)}
        palette={palette}
        title="Delete Certificate Batch?"
        message={`Remove "${confirmDeleteProject?.name}" from your saved batches? This action cannot be undone.`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirmDeleteProject(null)}
        onConfirm={async () => {
          if (confirmDeleteProject) {
            await deleteProject(confirmDeleteProject.id);
            setConfirmDeleteProject(null);
          }
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  pageTitle: {
    fontFamily: UI_FONTS.serifBold,
    fontSize: 24,
  },
  headerMeta: {
    fontFamily: UI_FONTS.medium,
    fontSize: 12,
  },
  newBatchBtn: {
    minHeight: 44,
    paddingHorizontal: 15,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  newBatchText: {
    fontFamily: UI_FONTS.bold,
    fontSize: 14,
  },
  listScroll: {
    padding: 16,
    gap: 14,
    paddingBottom: 34,
  },
  searchBox: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontFamily: UI_FONTS.medium,
    fontSize: 14,
  },
  emptyState: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 26,
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  emptyCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontFamily: UI_FONTS.serifBold,
    fontSize: 20,
    textAlign: 'center',
  },
  emptySub: {
    fontFamily: UI_FONTS.regular,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
  },
  emptyCta: {
    marginTop: 8,
    minHeight: 48,
    paddingHorizontal: 22,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCtaText: {
    fontFamily: UI_FONTS.bold,
    fontSize: 14,
  },
  batchCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  batchThumbWrap: {
    width: '100%',
    overflow: 'hidden',
  },
  batchFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    gap: 10,
  },
  batchName: {
    fontFamily: UI_FONTS.bold,
    fontSize: 16,
    marginBottom: 2,
  },
  batchMeta: {
    fontFamily: UI_FONTS.medium,
    fontSize: 12,
  },
  cardDeleteBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailTitleWrap: {
    flex: 1,
  },
  detailTitle: {
    fontFamily: UI_FONTS.serifBold,
    fontSize: 18,
  },
  detailMeta: {
    fontFamily: UI_FONTS.medium,
    fontSize: 11,
  },
  editBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  editBtnText: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 13,
  },
  detailScroll: {
    padding: 16,
    gap: 14,
    paddingBottom: 38,
  },
  previewCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  recipientBar: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  navArrow: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recipientCenter: {
    flex: 1,
    alignItems: 'center',
  },
  recipientName: {
    fontFamily: UI_FONTS.bold,
    fontSize: 15,
  },
  recipientCounter: {
    fontFamily: UI_FONTS.medium,
    fontSize: 11,
  },
  recipientChipRow: {
    gap: 8,
    paddingVertical: 2,
  },
  recipientChip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recipientChipText: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 13,
  },
  actionSection: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  sectionKicker: {
    fontFamily: UI_FONTS.bold,
    fontSize: 11,
    letterSpacing: 1.2,
    marginBottom: 2,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionBtnText: {
    fontFamily: UI_FONTS.bold,
    fontSize: 14,
  },
  fullRowBtn: {
    minHeight: 48,
    borderRadius: 13,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  fullRowText: {
    fontFamily: UI_FONTS.semibold,
    fontSize: 14,
  },
  driveBtn: {
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  driveBtnText: {
    fontFamily: UI_FONTS.bold,
    fontSize: 14,
  },
  deleteBatchBtn: {
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  deleteBatchText: {
    fontFamily: UI_FONTS.bold,
    fontSize: 14,
  },
});
