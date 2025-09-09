import { useState, useEffect } from 'react';
import {
  Card,
  CardBody,
  CardHeader,
  Button,
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Input,
  Select,
  SelectItem,
  Chip,
  useDisclosure,
  Divider,
  Textarea,
} from '@heroui/react';
import { Plus, Trash2, ExternalLink, RefreshCw } from 'lucide-react';

interface Credential {
  id: string;
  service: string;
  type: 'oauth2' | 'api_key' | 'service_account' | 'access_token';
  name: string;
  isActive: boolean;
  lastUsed?: string;
  createdAt: string;
  updatedAt: string;
  expiresAt?: string;
}

interface CredentialFormData {
  service: string;
  type: 'oauth2' | 'api_key' | 'service_account' | 'access_token';
  name: string;
  data: Record<string, any>;
}

export function CredentialsSettings() {
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState<CredentialFormData>({
    service: 'google_drive',
    type: 'oauth2',
    name: '',
    data: {},
  });
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Get userId from localStorage or session (temporary)
  const userId = localStorage.getItem('userId') || 'default-user';
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3100';

  // Fetch credentials
  const fetchCredentials = async () => {
    try {
      const response = await fetch(`${apiUrl}/api/v1/credentials`, {
        headers: {
          'x-user-id': userId,
        },
      });
      const data = await response.json();
      setCredentials(data.credentials || []);
    } catch (error) {
      console.error('Failed to fetch credentials:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCredentials();
  }, []);

  // OAuth2 flow no longer supported - users must provide their own credentials
  const handleOAuth2Connect = () => {
    alert('OAuth2フローはご自身のGoogle Cloudプロジェクトで設定してください。\n\n1. https://console.cloud.google.com でプロジェクトを作成\n2. OAuth2認証情報を作成\n3. 下のフォームにClient IDとClient Secretを入力してください');
  };

  // Handle manual credential submission
  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      let credentialData: Record<string, any> = {};

      if (formData.service === 'google_drive') {
        if (formData.type === 'oauth2') {
          // OAuth2 credentials
          credentialData = {
            clientId: formData.data.clientId,
            clientSecret: formData.data.clientSecret,
            refreshToken: formData.data.refreshToken,
          };
        } else if (formData.type === 'service_account') {
          // Service Account credentials
          credentialData = {
            serviceAccountKey: formData.data.serviceAccountKey,
          };
          if (formData.data.folderId) {
            credentialData.folderId = formData.data.folderId;
          }
        } else if (formData.type === 'api_key') {
          // API Key
          credentialData = {
            apiKey: formData.data.apiKey,
          };
        }
      }

      const response = await fetch(`${apiUrl}/api/v1/credentials`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': userId,
        },
        body: JSON.stringify({
          service: formData.service,
          type: formData.type,
          name: formData.name || `${formData.service} (${formData.type})`,
          data: credentialData,
        }),
      });

      if (response.ok) {
        await fetchCredentials();
        onClose();
        setFormData({
          service: 'google_drive',
          type: 'oauth2',
          name: '',
          data: {},
        });
      } else {
        const error = await response.json();
        console.error('Failed to create credential:', error);
        alert(error.error || 'Failed to create credential');
      }
    } catch (error) {
      console.error('Failed to create credential:', error);
      alert('Failed to create credential');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete credential
  const handleDelete = async (credentialId: string) => {
    if (!confirm('Are you sure you want to delete this credential?')) {
      return;
    }

    try {
      const response = await fetch(`${apiUrl}/api/v1/credentials/${credentialId}`, {
        method: 'DELETE',
        headers: {
          'x-user-id': userId,
        },
      });

      if (response.ok) {
        await fetchCredentials();
      }
    } catch (error) {
      console.error('Failed to delete credential:', error);
    }
  };

  // Validate credential
  const handleValidate = async (credentialId: string) => {
    try {
      const response = await fetch(`${apiUrl}/api/v1/credentials/${credentialId}/validate`, {
        method: 'POST',
        headers: {
          'x-user-id': userId,
        },
      });
      const result = await response.json();
      alert(result.valid ? 'Credential is valid!' : 'Credential validation failed');
    } catch (error) {
      console.error('Failed to validate credential:', error);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      <Card>
        <CardHeader className="flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold">認証情報管理</h2>
            <p className="text-sm text-default-500 mt-1">
              外部サービスの認証情報を管理します
            </p>
          </div>
          <Button
            color="primary"
            startContent={<Plus size={18} />}
            onPress={onOpen}
          >
            認証情報を追加
          </Button>
        </CardHeader>
        <CardBody>
          {loading ? (
            <div className="text-center py-8">読み込み中...</div>
          ) : credentials.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-default-500 mb-4">
                認証情報がまだ設定されていません
              </p>
              <Button
                color="primary"
                variant="flat"
                startContent={<Plus size={18} />}
                onPress={onOpen}
              >
                最初の認証情報を追加
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {credentials.map((credential) => (
                <Card key={credential.id} className="border">
                  <CardBody className="p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="font-semibold">{credential.name}</h3>
                          <Chip
                            size="sm"
                            color={credential.isActive ? 'success' : 'default'}
                            variant="flat"
                          >
                            {credential.isActive ? 'アクティブ' : '非アクティブ'}
                          </Chip>
                        </div>
                        <div className="space-y-1 text-sm text-default-500">
                          <p>サービス: {credential.service}</p>
                          <p>タイプ: {credential.type}</p>
                          <p>作成日: {new Date(credential.createdAt).toLocaleDateString()}</p>
                          {credential.lastUsed && (
                            <p>最終使用: {new Date(credential.lastUsed).toLocaleDateString()}</p>
                          )}
                          {credential.expiresAt && (
                            <p className="text-warning">
                              有効期限: {new Date(credential.expiresAt).toLocaleDateString()}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="flat"
                          startContent={<RefreshCw size={16} />}
                          onPress={() => handleValidate(credential.id)}
                        >
                          検証
                        </Button>
                        <Button
                          size="sm"
                          color="danger"
                          variant="flat"
                          startContent={<Trash2 size={16} />}
                          onPress={() => handleDelete(credential.id)}
                        >
                          削除
                        </Button>
                      </div>
                    </div>
                  </CardBody>
                </Card>
              ))}
            </div>
          )}
        </CardBody>
      </Card>

      {/* Add Credential Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="2xl">
        <ModalContent>
          <ModalHeader>認証情報を追加</ModalHeader>
          <ModalBody>
            <div className="space-y-4">
              <Select
                label="サービス"
                value={formData.service}
                onChange={(e) => setFormData({ ...formData, service: e.target.value })}
              >
                <SelectItem key="google_drive">
                  Google Drive
                </SelectItem>
                <SelectItem key="dropbox">
                  Dropbox
                </SelectItem>
                <SelectItem key="s3">
                  Amazon S3
                </SelectItem>
              </Select>

              {formData.service === 'google_drive' && (
                <>
                  <div className="p-4 bg-warning-50 rounded-lg">
                    <p className="text-sm mb-3 font-semibold">重要: ご自身のGoogle Cloud認証情報が必要です</p>
                    <p className="text-xs text-default-600 mb-3">
                      BYOKモデルのため、ご自身のGoogle Cloudプロジェクトで認証情報を作成してください。
                    </p>
                    <Button
                      color="warning"
                      variant="flat"
                      startContent={<ExternalLink size={18} />}
                      onPress={() => window.open('https://console.cloud.google.com', '_blank')}
                      className="w-full"
                    >
                      Google Cloud Consoleを開く
                    </Button>
                  </div>

                  <Divider />

                  <p className="text-sm text-default-500">認証情報を入力してください:</p>

                  <Select
                    label="認証タイプ"
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value as any })}
                  >
                    <SelectItem key="oauth2">
                      OAuth2
                    </SelectItem>
                    <SelectItem key="service_account">
                      Service Account
                    </SelectItem>
                    <SelectItem key="api_key">
                      API Key
                    </SelectItem>
                  </Select>

                  <Input
                    label="名前"
                    placeholder="例: 個人用Google Drive"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />

                  {formData.type === 'oauth2' && (
                    <>
                      <Input
                        label="Client ID"
                        placeholder="xxxxx.apps.googleusercontent.com"
                        value={formData.data.clientId || ''}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            data: { ...formData.data, clientId: e.target.value },
                          })
                        }
                      />
                      <Input
                        label="Client Secret"
                        type="password"
                        placeholder="GOCSPX-xxxxx"
                        value={formData.data.clientSecret || ''}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            data: { ...formData.data, clientSecret: e.target.value },
                          })
                        }
                      />
                      <Input
                        label="Refresh Token"
                        placeholder="1//xxxxx"
                        value={formData.data.refreshToken || ''}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            data: { ...formData.data, refreshToken: e.target.value },
                          })
                        }
                      />
                    </>
                  )}

                  {formData.type === 'service_account' && (
                    <>
                      <Textarea
                        label="Service Account Key (JSON)"
                        placeholder='{"type":"service_account",...}'
                        rows={6}
                        value={formData.data.serviceAccountKey || ''}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            data: { ...formData.data, serviceAccountKey: e.target.value },
                          })
                        }
                      />
                      <Input
                        label="デフォルトフォルダID（オプション）"
                        placeholder="1234567890abcdef"
                        value={formData.data.folderId || ''}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            data: { ...formData.data, folderId: e.target.value },
                          })
                        }
                      />
                    </>
                  )}

                  {formData.type === 'api_key' && (
                    <Input
                      label="API Key"
                      type="password"
                      placeholder="AIzaSyxxxxx"
                      value={formData.data.apiKey || ''}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          data: { ...formData.data, apiKey: e.target.value },
                        })
                      }
                    />
                  )}
                </>
              )}
            </div>
          </ModalBody>
          <ModalFooter>
            <Button variant="flat" onPress={onClose}>
              キャンセル
            </Button>
            <Button
              color="primary"
              onPress={handleSubmit}
              isLoading={isSubmitting}
            >
              保存
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
}