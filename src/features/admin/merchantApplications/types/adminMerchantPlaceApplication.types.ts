import type { AuthErrorResponse } from '../../../../types/auth.types'
import type { MerchantPlaceApplicationNewPlace } from '../../../merchant/placeApplication/types/merchantPlaceApplication.types'

export type MerchantPlaceApplicationType = 'NEW_PLACE' | 'EXISTING_PLACE_CLAIM'
export type MerchantPlaceApplicationStatus =
  | 'DRAFT'
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'COMPLETED'
  | 'CANCELED'
export type MerchantPlaceApplicationDocumentType =
  | 'BUSINESS_REGISTRATION'
  | 'IDENTITY_DOCUMENT'
  | 'REPRESENTATIVE_IMAGE'

export interface AdminMerchantPlaceApplicationListItem {
  id: number
  applicantUserId: number
  applicationType: MerchantPlaceApplicationType
  status: MerchantPlaceApplicationStatus
  legalName: string
  businessName: string
  maskedBusinessRegistrationNumber: string | null
  merchantDisplayName: string
  placeName: string | null
  existingPlaceId: number | null
  submittedAt: string | null
  updatedAt: string | null
}

export interface AdminMerchantPlaceApplicationAttachment {
  id: number
  documentType: MerchantPlaceApplicationDocumentType
  originalFilename: string
  contentType: string
  fileSize: number
  uploadedAt: string | null
  retentionExpiresAt: string | null
  displayOrder: number
}

export interface AdminMerchantPlaceApplication extends Omit<AdminMerchantPlaceApplicationListItem, 'maskedBusinessRegistrationNumber'> {
  businessRegistrationNumber?: string | null
  merchantContactEmail: string | null
  merchantDescription: string | null
  merchantContactPhone: string | null
  newPlace: MerchantPlaceApplicationNewPlace | null
  claimReason: string | null
  reviewReason: string | null
  placeId: number | null
  reviewedAt: string | null
  completedAt: string | null
  canceledAt: string | null
  createdAt: string | null
  version: number
  submissionVersion: number
  attachments: AdminMerchantPlaceApplicationAttachment[]
}

export interface AdminMerchantPlaceApplicationPage {
  items: AdminMerchantPlaceApplicationListItem[]
  page: number
  limit: number
  total: number
  totalPages: number
  hasNext: boolean
}

export interface MerchantPlaceApplicationReviewRequest {
  reviewedVersion: number
  reason: string
}

export type AdminMerchantPlaceApplicationErrorResponse = AuthErrorResponse<string>
