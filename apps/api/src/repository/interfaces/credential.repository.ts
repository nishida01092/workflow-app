import type { Credential, CreateCredentialInput, UpdateCredentialInput } from '../../entity/credential';

export interface ICredentialRepository {
  create(input: CreateCredentialInput): Promise<Credential>;
  findById(id: string): Promise<Credential | null>;
  findByUserId(userId: string): Promise<Credential[]>;
  findByUserAndService(userId: string, service: string): Promise<Credential[]>;
  findActiveByUserAndService(userId: string, service: string): Promise<Credential | null>;
  update(id: string, input: UpdateCredentialInput): Promise<Credential>;
  delete(id: string): Promise<void>;
  markAsUsed(id: string): Promise<void>;
  refreshToken(id: string, newTokenData: Partial<Credential['data']>): Promise<Credential>;
}