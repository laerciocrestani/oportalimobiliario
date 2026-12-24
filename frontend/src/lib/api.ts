import { clearSharedToken, currentToken, writeSharedToken } from '@/lib/auth-token'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://api.localhost:8011/api'

export type AuthUser = {
  id: number
  name: string
  email: string
  role: string
  tenant_id: number | null
  permissions?: string[]
}

export type TeamMember = {
  id: number
  name: string
  email: string
  permissions: string[]
  created_at?: string
}

export type SignatureWitnessKind = 'team_user' | 'selling_broker'

export type SignatureWitnessSlot = {
  position: number
  kind: SignatureWitnessKind
  user_id: number | null
}

export type SignatureSettings = {
  proposal_signer_user_id: number | null
  witness_slots: SignatureWitnessSlot[]
}

export type SignatureSettingsInput = {
  proposal_signer_user_id: number
  witness_slots: Array<{ kind: SignatureWitnessKind; user_id: number | null }>
}

export type Amenity = {
  id: number
  slug: string
  name: string
  active: boolean
}

export type InccIndex = {
  id: number
  competence: string
  value: string
  source: 'job' | 'manual'
  fetched_at: string | null
}

export type InccHint = {
  competence: string
  value: string
  is_index_number: boolean
}

export type UnitResolvedDefaults = {
  ceiling_type: string | null
  opening_type: string | null
  flooring_type: string | null
  solar_position: string | null
  sun_period: string | null
}

export type ContractCustomVariable = {
  slug: string
  label: string
  placeholder?: string
  multiline?: boolean
}

export type ContractTemplate = {
  id: number
  name: string
  body_markdown: string
  custom_variables: ContractCustomVariable[]
  is_active: boolean
  created_at?: string
  updated_at?: string
}

export type ContractSystemVariable = {
  slug: string
  label: string
  group: string
}

export type ContractIssuePreview = {
  template: { id: number; name: string }
  system_values: Record<string, string>
  custom_variables: ContractCustomVariable[]
  unknown_placeholders: string[]
  required_custom_slugs: string[]
  suggested_price: string | number | null
}

export type ContractIssueResult = {
  status: string
  frozen_price_brl: string | number | null
  attachment: {
    id: number
    kind: string
    original_name: string
    file_url: string
  }
}

export type ContractReview = {
  templates: Array<{ id: number; name: string }>
  template_id: number | null
  body: string
  html: string
}

export type ProposalIssuePreview = ContractIssuePreview

export type ProposalIssueResult = {
  attachment: {
    id: number
    kind: string
    original_name: string
    file_url: string
  }
}

export type BrokerProposalVariable = ContractCustomVariable & {
  required?: boolean
}

export type BrokerProposalTemplate = {
  id: number
  name: string
  body_markdown: string
  variables: BrokerProposalVariable[]
  prefill: Record<string, string>
}

export type LoginResponse = {
  token: string
  user: AuthUser
}

export type UnitsSummary = {
  total: number
  available: number
  pre_reserved: number
  reserved: number
  sold: number
  unavailable: number
}

export type CountRange = { min: number; max: number }

/** Only on GET /builder/buildings. */
export type BuildingListCard = {
  towers_count: number
  blocks_count: number
  floors_above: CountRange | null
  basements: CountRange | null
  price_min: string | null
  price_max: string | null
}

export type FloorKind = 'residential' | 'commercial' | 'garage' | 'hall'

export type FloorUnitType =
  | 'apartment'
  | 'penthouse'
  | 'duplex'
  | 'triplex'
  | 'garden'
  | 'loft'
  | 'studio'
  | 'flat'
  | 'store'

export type Floor = {
  id: string
  tower_id: string
  number: number
  kind: FloorKind
  unit_type?: FloorUnitType | null
        customized?: boolean
        not_sellable?: boolean
        garage_floor_numbers?: number[]
}

export type Tower = {
  id: string
  name: string
  sort_order: number
  building_id?: string
  floors_count?: number
  reference_floor?: number | null
  delivery_month?: string | null
  ready_to_move?: boolean
  delivery_label?: string | null
  floors?: Floor[]
  units_summary?: UnitsSummary
  units?: Unit[]
}

export type BuildingStructurePayload = {
  towers: Array<{
    id?: string
    name: string
    floors_count?: number
    reference_floor?: number | null
    floors?: Array<{
      number: number
      kind: FloorKind
      unit_type?: FloorUnitType | null
      garage_floor_numbers?: number[]
      not_sellable?: boolean
    }>
  }>
}

export type BuildingUnitGridPayload = {
  towers: Array<{
    id: string
    reference_floor?: number | null
    floors: Array<{
      number: number
      kind: FloorKind
      unit_type?: FloorUnitType | null
      customized?: boolean
      not_sellable?: boolean
      units: Array<{
        code: string
        role?: 'habitable' | 'garage'
        no_garage?: boolean
        not_sellable?: boolean
        garage_floor_number?: number | null
        assigned_garage_codes?: string[]
        area_m2?: number | null
        private_area_m2?: number | null
        total_area_m2?: number | null
        bedrooms?: number | null
        bathrooms?: number | null
        suites?: number | null
        powder_rooms?: number | null
        balconies?: number | null
        price_base?: number | null
        price_competence?: string | null
        property_position?: string | null
        solar_position?: string | null
        sun_period?: string | null
        ceiling_type?: string | null
        opening_type?: string | null
        flooring_type?: string | null
        amenity_ids?: number[]
      }>
    }>
  }>
}

export type CoverImage = {
  id: number
  url: string
}

export type BuildingFormKind = 'vertical' | 'subdivision' | 'house' | 'townhouse' | 'semi_detached'

export type BlockLayout = 'single' | 'double'

export type SubdivisionLot = {
  id: string
  code: string
  grid_column: number | null
  sort_order: number
  area_m2: string | null
  frontage_m: string | null
  rear_m: string | null
  left_side_m: string | null
  right_side_m: string | null
  corner: boolean
  price: string | null
  status: string
  locked: boolean
}

export type SubdivisionBlock = {
  id: string
  name: string
  layout: BlockLayout
  sort_order: number
  lots: SubdivisionLot[]
}

export type SubdivisionStructure = {
  building_id: string
  blocks: SubdivisionBlock[]
}

export type SubdivisionStructurePayload = {
  blocks: Array<{
    id?: string
    name: string
    layout: BlockLayout
    lots: Array<{
      id?: string
      code: string
      area_m2: number | null
      frontage_m: number | null
      rear_m: number | null
      left_side_m: number | null
      right_side_m: number | null
      corner: boolean
      price: number | null
      status: string
    }>
  }>
}

export type HouseSheet = {
  built_area_m2: string | null
  bedrooms: number | null
  suites: number | null
  bathrooms: number | null
  powder_rooms: number | null
  balconies: number | null
  parking_spaces: number
  solar_position: string | null
  sun_period: string | null
  ceiling_type: string | null
  opening_type: string | null
  flooring_type: string | null
}

export type HouseSheetInput = {
  built_area_m2: number | null
  bedrooms: number | null
  suites: number | null
  bathrooms: number | null
  powder_rooms: number | null
  balconies: number | null
  parking_spaces: number
  solar_position: string | null
  sun_period: string | null
  ceiling_type: string | null
  opening_type: string | null
  flooring_type: string | null
}

export type HouseAndLotLot = SubdivisionLot & {
  house: HouseSheet | null
}

export type HouseAndLotBlock = Omit<SubdivisionBlock, 'lots'> & {
  lots: HouseAndLotLot[]
}

export type HouseAndLotStructure = {
  building_id: string
  blocks: HouseAndLotBlock[]
}

export type HouseAndLotStructurePayload = {
  blocks: Array<{
    id?: string
    name: string
    layout: 'single'
    lots: Array<{
      id?: string
      code: string
      area_m2: number | null
      frontage_m: number | null
      rear_m: number | null
      left_side_m: number | null
      right_side_m: number | null
      corner: boolean
      price: number | null
      status: string
      house: HouseSheetInput
    }>
  }>
}

export type HouseUnit = {
  id: string
  code: string
  area_m2: string | null
  frontage_m: string | null
  rear_m: string | null
  left_side_m: string | null
  right_side_m: string | null
  corner: boolean
  price: string | null
  status: string
  locked: boolean
  house: HouseSheet | null
}

export type HouseStructure = {
  building_id: string
  unit: HouseUnit | null
}

export type HouseStructurePayload = {
  code: string
  area_m2: number | null
  frontage_m: number | null
  rear_m: number | null
  left_side_m: number | null
  right_side_m: number | null
  corner: boolean
  price: number | null
  status: string
  house: HouseSheetInput
}

export type Building = {
  id: string
  slug: string
  name: string
  form?: BuildingFormKind
  category?: 'residential' | 'commercial' | 'mixed'
  description: string | null
  zip?: string | null
  street?: string | null
  number?: string | null
  complement?: string | null
  neighborhood?: string | null
  city: string | null
  state: string | null
  ceiling_type?: string | null
  opening_type?: string | null
  flooring_type?: string | null
  solar_position?: string | null
  sun_period?: string | null
  published: boolean
  deactivated_at?: string | null
  wizard_step?: number
  wizard_completed_at?: string | null
  seo_title: string | null
  seo_description: string | null
  price_mode?: 'incc' | 'fixed'
  block_naming?: 'letters' | 'numbers'
  delivery_month?: string | null
  ready_to_move?: boolean
  delivery_label?: string | null
  units_count?: number
  units_summary?: UnitsSummary
  list_card?: BuildingListCard
  cover_image?: CoverImage | null
  towers?: Tower[]
  units?: Unit[]
  amenities?: Amenity[]
  tenant?: { id: number; name: string }
}

export type CepAddress = {
  zip: string
  street: string
  neighborhood: string
  city: string
  state: string
  complement: string
}

export type UnitPreHold = {
  reservation_id: number
  expires_at: string | null
  held_by_me: boolean
}

export type Unit = {
  id: string
  code: string
  floor: number | null
  floor_id?: string | null
  floor_kind?: FloorKind | null
  area_m2: string | null
  private_area_m2?: string | null
  total_area_m2?: string | null
  bedrooms?: number | null
  bathrooms?: number | null
  suites?: number | null
  powder_rooms?: number | null
  balconies?: number | null
  price: string | null
  price_base?: string | null
  price_competence?: string | null
  price_incc_current?: string | null
  property_position?: string | null
  solar_position?: string | null
  sun_period?: string | null
  ceiling_type?: string | null
  opening_type?: string | null
  flooring_type?: string | null
  status: string
  role?: 'habitable' | 'garage'
  is_garage?: boolean
  no_garage?: boolean
  not_sellable?: boolean
  floor_not_sellable?: boolean
  garage_floor_id?: string | null
  garage_stock_floor_ids?: string[]
  assigned_garage_units?: Array<{ id: string; code: string }>
  tower_id?: string
  tower?: Pick<Tower, 'id' | 'name'>
  block_id?: string | null
  block?: { id: string; name: string; sort_order?: number } | null
  plot?: {
    area_m2: string | null
    frontage_m: string | null
    rear_m: string | null
    left_side_m: string | null
    right_side_m: string | null
    corner: boolean
  } | null
  house?: HouseSheet | null
  building?: Building
  reservation?: Reservation | null
  pre_hold?: UnitPreHold | null
  amenities?: Amenity[]
  inherited_amenities?: Amenity[]
  extra_amenities?: Amenity[]
  resolved_defaults?: UnitResolvedDefaults
}

export type GarageUnit = {
  id: string
  code: string
  price: string | null
  status: string
  private_area_m2?: string | null
  floor_kind: 'garage'
}

export type Tenant = {
  id: number
  name: string
  slug: string
  primary_email?: string | null
  logo_url?: string | null
  active: boolean
}

export type CreateTenantInput = {
  name: string
  email: string
  slug?: string
  active?: boolean
  logo?: File
}

export type TenantAdminSetupPreview = {
  name: string
  email: string
  tenant_name: string
  status: 'pending' | 'accepted' | 'expired'
  expires_at: string
}

export type TenantDetail = Tenant & {
  users_count?: number
}

export type TenantBuilderUser = {
  id: number
  name: string
  email: string
  permissions: string[]
}

export type ImpersonationResponse = {
  redirect_url: string
  expires_in: number
}

export type BrokerInvite = {
  id: number
  name: string
  email: string | null
  phone: string | null
  channel: 'email' | 'whatsapp' | 'link'
  token: string
  status: 'pending' | 'accepted' | 'declined' | 'expired' | 'revoked'
  delivery_status: 'pending' | 'sent' | 'delivered' | 'failed' | null
  broker_id: number | null
  accepted_at: string | null
  declined_at: string | null
  expires_at: string
  last_sent_at: string
  created_at: string
  invite_url: string
}

export type BrokerInvitePreview = {
  name: string
  email: string | null
  requires_email: boolean
  tenant_name: string
  status: string
  expires_at: string
}

export type CreateBrokerInviteInput = {
  name: string
  channel: 'email' | 'whatsapp'
  email?: string
  phone?: string
}

export type TenantInviteLink = {
  token: string
  invite_url: string
  regenerated_at: string | null
  created_at: string
}

export type PendingBroker = {
  id: number
  building_request_id: number | null
  broker_id: number
  name: string
  email: string | null
  phone: string | null
  requested_at: string
  building_name: string | null
}

export type BrokerJoinPreview = {
  tenant_name: string
  type: 'open'
}

export type BrokerProfile = {
  role: 'broker'
  tenant_context: boolean
  access_status: 'active' | 'pending_only' | 'restricted'
  pending_approvals: Array<{
    tenant_id: number
    tenant_name: string
    requested_at: string
  }>
  inactive_tenants: Array<{
    tenant_id: number
    tenant_name: string
    revoked_at: string | null
  }>
  has_approved_access: boolean
}

export type LinkedBroker = {
  id: number
  name: string
  email: string | null
  phone: string | null
  status: 'active' | 'inactive'
  accepted_at: string
  revoked_at: string | null
  buildings_count: number
  buildings: Array<{ id: string; name: string }>
}

export type GrantedBuilding = {
  id: string
  name: string
  granted_at: string | null
}

export type BrokerClient = {
  id: number
  name: string
  phone: string
  email: string | null
}

export type Reservation = {
  id: number
  unit_id: string
  client_id: number | null
  broker_id: number
  status?: string
  expires_at: string | null
  draft_expires_at?: string | null
  review_deadline_at?: string | null
  created_at?: string
  unit?: Unit
  client?: BrokerClient
  broker?: Pick<LinkedBroker, 'id' | 'name'>
  messages_count?: number
  garage_units?: GarageUnit[]
}

export type ReservationMessage = {
  id: number
  body: string
  created_at: string
  author: {
    id: number
    name: string
    role: string
  }
}

export type ReservationSituationStep = {
  key: string
  label: string
  occurred_at: string | null
}

export type ReservationWaitingOn = 'broker' | 'builder' | 'witness'

export type ReservationSituation = {
  previous: ReservationSituationStep | null
  current: ReservationSituationStep & {
    status: 'current' | 'failed' | 'completed'
    waiting_on: ReservationWaitingOn | null
  }
  next: ReservationSituationStep | null
}

export type ReservationKanbanColumn =
  | 'pre_reservation'
  | 'proposal_review'
  | 'proposal_formalization'
  | 'docs_deposit'
  | 'contract'
  | 'sold'
  | 'cancelled'

export type BuilderReservationListItem = {
  id: number
  status: string
  created_at: string
  expires_at: string
  review_deadline_at?: string | null
  messages_count: number
  unread_messages_count?: number
  needs_reply: boolean
  needs_proposal_decision: boolean
  needs_deposit_proof_approval: boolean
  needs_witness_signature: boolean
  needs_sold_validation: boolean
  needs_action: boolean
  pending_action: string | null
  deposit_overdue: boolean
  kanban_column: ReservationKanbanColumn
  allowed_kanban_moves: ReservationKanbanColumn[]
  situation: ReservationSituation
  client: Pick<BrokerClient, 'id' | 'name'> | null
  broker: Pick<LinkedBroker, 'id' | 'name'> | null
  unit: {
    id: string
    code: string
    price?: string | null
    building: Pick<Building, 'id' | 'name'> | null
  } | null
  garage_units?: GarageUnit[]
  signature_progress?: {
    signed: number
    total: number
  } | null
}

export type ReservationPendingActionCount = {
  count: number
  witness_scope: boolean
}

export type ReservationPendingRepliesCount = {
  count: number
}

export type ReservationWitness = {
  slot: number
  signed_at: string | null
  is_current_user: boolean
  user: { id: number; name: string } | null
}

export type ReservationWitnessCandidate = {
  id: number
  name: string
}

export type ReservationTimelineStepStatus =
  | 'completed'
  | 'current'
  | 'upcoming'
  | 'skipped'
  | 'failed'

export type ReservationTimelineStep = {
  key: string
  label: string
  status: ReservationTimelineStepStatus
  occurred_at: string | null
  due_at: string | null
  actor: { id: number; name: string; role: string } | null
  actions: string[]
}

export type ReservationAttachment = {
  id: number
  kind: string
  original_name: string
  mime_type: string
  size_bytes: number
  uploaded_by: number
  created_at: string | null
  file_url: string
}

export type ReservationTimelineClient = {
  id: number
  name: string
  phone: string
  email: string | null
}

export type SignatureProcessPartyState = 'processing' | 'waiting' | 'done' | 'refused'

export type SignatureProcessParty = {
  key?: string
  role: 'builder' | 'broker' | 'buyer' | 'witness'
  label: string
  name: string
  status: 'pending' | 'signed' | 'refused'
  signed_at?: string | null
}

export type SignatureProcess = {
  sent_at: string
  due_at: string
  parties: SignatureProcessParty[]
}

export type ReservationTimeline = {
  reservation_id: number
  current_stage: string
  expires_at: string | null
  deposit_overdue: boolean
  unit: {
    id: string
    code: string
    status: string
    price?: string | null
    building_name?: string | null
  }
  garage_units?: GarageUnit[]
  client: ReservationTimelineClient | null
  current_proposal: ReservationProposal | null
  current_deposit_proof: ReservationAttachment | null
  current_signed_contract: ReservationAttachment | null
  current_builder_signed_contract: ReservationAttachment | null
  witnesses: ReservationWitness[]
  attachments: ReservationAttachment[]
  signature_process?: SignatureProcess | null
  steps: ReservationTimelineStep[]
}

export type ReservationContractDataInput = {
  client_name: string
  client_phone: string
  client_email: string
  client_cpf: string
  client_rg: string
  address: string
  city: string
  state: string
  zip: string
  marital_status: string
  nationality: string
  spouse_name: string
  spouse_phone: string
  spouse_email: string
  spouse_cpf: string
  spouse_rg: string
  spouse_nationality: string
}

export type ProposalPartyKind = 'individual' | 'company'

export type BrokerBuyer = {
  party_kind: ProposalPartyKind
  client_name: string
  client_phone: string
  client_email: string | null
  client_cpf: string
  client_rg: string | null
  address: string | null
  city: string | null
  state: string | null
  zip: string | null
  marital_status: string | null
  nationality: string | null
  profession: string | null
  spouse_name: string | null
  spouse_cpf: string | null
}

export type ProposalCommercialTerms = {
  description?: string | null
  reinforcements: Array<{ amount: string | null; due_on: string | null }>
  dations: string[]
}

export type ReservationProposalInput = {
  client_name: string
  client_phone: string
  party_kind: ProposalPartyKind
  client_cpf: string
  payment_terms: string
  deposit_kind: 'pix' | 'asset'
  address: string
  city: string
  state: string
  zip: string
  commercial_terms?: ProposalCommercialTerms | null
  client_email?: string
  client_rg?: string
  marital_status?: string
  nationality?: string
  profession?: string
  spouse_name?: string
  spouse_cpf?: string
}

export type ReservationProposal = ReservationProposalInput & {
  id: number
  version: number
  decision: 'accepted' | 'rejected' | 'returned' | null
  decision_note: string | null
  submitted_by: number
  decided_by: number | null
  decided_at: string | null
  created_at: string | null
  attachments?: ReservationAttachment[]
  client_email: string
  client_cpf: string
  client_rg?: string | null
  address: string
  city: string
  state: string
  zip: string
  marital_status: string
  nationality: string
  spouse_name?: string | null
  spouse_phone?: string | null
  spouse_email?: string | null
  spouse_cpf?: string | null
  spouse_rg?: string | null
  spouse_nationality?: string | null
  land_value: number
  commercial_terms?: ProposalCommercialTerms | null
}

export type ProposalDecision = 'accepted' | 'rejected' | 'returned'

export type Paginated<T> = {
  data: T[]
  current_page: number
  last_page: number
  per_page?: number
  total?: number
}

export type UserActivityActor = {
  id: number
  name: string
  email: string
}

export type UserActivityEvent = {
  id: number
  action: string
  message: string
  resource_type: string | null
  resource_id: number | null
  old_values: Record<string, unknown> | null
  new_values: Record<string, unknown> | null
  tenant_id: number | null
  actor_user_id: number | null
  actor: UserActivityActor | null
  impersonator_user_id: number | null
  impersonated_user_id: number | null
  created_at: string | null
}

export type ActivityMember = {
  id: number
  name: string
  email: string
}

export type ActivityListParams = {
  from: string
  to: string
  user_id?: number
  tenant_id?: number
  action?: string
  page?: number
}

export type BuildingMediaCategory = 'internal' | 'external' | 'floor_plan'

export type BuildingMapPoint = {
  latitude: number
  longitude: number
  label: string
}

export type BuildingMedia = {
  id: number
  building_id: string
  category: BuildingMediaCategory
  original_name: string
  mime_type: string
  size_bytes: number
  published: boolean
  sort_order: number
  url: string
  created_at?: string
}

export type DationKind = 'land' | 'house' | 'apartment'

export type DationStatus = 'draft' | 'published'

export type DationOccupancy = 'vacant' | 'occupied' | 'rented'

export type DationEncumbrance = 'clear' | 'encumbered'

export type DationTopography = 'flat' | 'uphill' | 'downhill'

export type DationListItem = {
  id: string
  label: string
  kind: DationKind | null
  price_brl: string | null
  status: DationStatus
  city: string | null
  neighborhood: string | null
  updated_at: string
}

export type DationListParams = {
  q?: string
  page?: number
  per_page?: number
}

export type DationMedia = {
  id: number
  original_name: string
  mime_type: 'image/jpeg' | 'image/png' | 'image/webp'
  size_bytes: number
  sort_order: number
}

export type Dation = DationListItem & {
  zip: string | null
  street: string | null
  number: string | null
  complement: string | null
  state: string | null
  occupancy: DationOccupancy | null
  encumbrance: DationEncumbrance | null
  encumbrance_notes: string | null
  registry_number: string | null
  previous_owner_name: string | null
  previous_owner_cpf: string | null
  land_area_m2: string | null
  built_area_m2: string | null
  private_area_m2: string | null
  topography: DationTopography | null
  walled: boolean | null
  bedrooms: number | null
  suites: number | null
  bathrooms: number | null
  parking_spaces: number | null
  floor_number: number | null
  condominium_name: string | null
  description: string | null
  amenity_ids: number[]
  published_at: string | null
  media: DationMedia[]
}

export type DationWrite = {
  kind?: DationKind | null
  price_brl?: number | string | null
  zip?: string | null
  street?: string | null
  number?: string | null
  complement?: string | null
  neighborhood?: string | null
  city?: string | null
  state?: string | null
  occupancy?: DationOccupancy | null
  encumbrance?: DationEncumbrance | null
  encumbrance_notes?: string | null
  registry_number?: string | null
  previous_owner_name?: string | null
  previous_owner_cpf?: string | null
  land_area_m2?: number | string | null
  built_area_m2?: number | string | null
  private_area_m2?: number | string | null
  topography?: DationTopography | null
  walled?: boolean | null
  bedrooms?: number | null
  suites?: number | null
  bathrooms?: number | null
  parking_spaces?: number | null
  floor_number?: number | null
  condominium_name?: string | null
  description?: string | null
  amenity_ids?: number[]
}

export class ApiRequestError extends Error {
  status: number

  errors?: Record<string, string[]>

  code?: string

  action?: string

  constructor(
    message: string,
    status: number,
    errors?: Record<string, string[]>,
    code?: string,
    action?: string,
  ) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
    this.errors = errors
    this.code = code
    this.action = action
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  auth = true,
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.headers as Record<string, string>),
  }

  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json'
  }

  if (auth) {
    const token = getToken()
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
  }

  const response = await fetch(`${API_URL}${path}`, { ...options, headers })

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as
      | { message?: string; errors?: Record<string, string[]>; code?: string; action?: string }
      | null

    throw new ApiRequestError(
      body?.message ?? `API error: ${response.status}`,
      response.status,
      body?.errors,
      body?.code,
      body?.action,
    )
  }

  if (response.status === 204) {
    return undefined as T
  }

  return response.json() as Promise<T>
}

function toQueryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams()

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === '') {
      continue
    }

    search.set(key, String(value))
  }

  const query = search.toString()

  return query === '' ? '' : `?${query}`
}

async function apiSubmitForm<T>(path: string, formData: FormData): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  }

  const token = getToken()
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers,
    body: formData,
  })

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as
      | { message?: string; errors?: Record<string, string[]> }
      | null

    throw new ApiRequestError(body?.message ?? `API error: ${response.status}`, response.status, body?.errors)
  }

  return response.json() as Promise<T>
}

async function apiUpload<T>(path: string, formData: FormData): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  }

  const token = getToken()
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers,
    body: formData,
  })

  if (!response.ok) {
    throw new Error(`API error: ${response.status}`)
  }

  return response.json() as Promise<T>
}

export async function fetchAuthenticatedBlob(path: string): Promise<Blob> {
  const headers: Record<string, string> = {}
  const token = getToken()
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(`${API_URL}${path}`, { headers })

  if (!response.ok) {
    throw new Error(`API error: ${response.status}`)
  }

  return response.blob()
}

export async function login(email: string, password: string): Promise<LoginResponse> {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email, password }),
  })

  if (!response.ok) {
    throw new Error('Credenciais inválidas')
  }

  return response.json() as Promise<LoginResponse>
}

export async function exchangeImpersonationCode(code: string): Promise<LoginResponse> {
  const response = await fetch(`${API_URL}/auth/impersonate/exchange`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ code }),
  })

  if (!response.ok) {
    throw new Error('Código inválido ou expirado')
  }

  return response.json() as Promise<LoginResponse>
}

export function saveToken(token: string): void {
  writeSharedToken(token)
}

export function getToken(): string | null {
  return currentToken()
}

export function clearToken(): void {
  clearSharedToken()
}

export async function logout(): Promise<void> {
  try {
    await apiFetch<{ message: string }>('/auth/logout', { method: 'POST' })
  } finally {
    clearToken()
  }
}

export async function fetchMe(): Promise<AuthUser> {
  return apiFetch<AuthUser>('/auth/me')
}

export type BuildingUpdateInput = Omit<Partial<Building>, 'slug'> & {
  slug?: string | null
  amenity_ids?: number[]
  deactivated?: boolean
}

export const builderApi = {
  listBuildings: (listingStatus?: 'published' | 'draft' | 'inactive') => {
    const query = listingStatus ? `?listing_status=${listingStatus}` : ''

    return apiFetch<Building[]>(`/builder/buildings${query}`)
  },
  getBuilding: (id: string) => apiFetch<Building>(`/builder/buildings/${id}`),
  createBuilding: (data: Partial<Building> & { amenity_ids?: number[] }) =>
    apiFetch<Building>('/builder/buildings', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  lookupCep: (cep: string) => apiFetch<CepAddress>(`/builder/cep/${cep}`),
  listAmenities: () => apiFetch<Amenity[]>('/builder/amenities'),
  listDations: (params?: DationListParams) =>
    apiFetch<Paginated<DationListItem>>(`/builder/dations${toQueryString({
      q: params?.q,
      page: params?.page,
      per_page: params?.per_page,
    })}`),
  getDation: (id: string) => apiFetch<Dation>(`/builder/dations/${id}`),
  createDation: (data: DationWrite) =>
    apiFetch<Dation>('/builder/dations', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateDation: (id: string, data: DationWrite) =>
    apiFetch<Dation>(`/builder/dations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  publishDation: (id: string) =>
    apiFetch<Dation>(`/builder/dations/${id}/publish`, { method: 'POST' }),
  unpublishDation: (id: string) =>
    apiFetch<Dation>(`/builder/dations/${id}/unpublish`, { method: 'POST' }),
  deleteDation: (id: string) =>
    apiFetch<void>(`/builder/dations/${id}`, { method: 'DELETE' }),
  uploadDationMedia: (id: string, file: File) => {
    const formData = new FormData()
    formData.append('file', file)

    return apiUpload<DationMedia>(`/builder/dations/${id}/media`, formData)
  },
  reorderDationMedia: (id: string, ids: number[]) =>
    apiFetch<DationMedia[]>(`/builder/dations/${id}/media/order`, {
      method: 'PATCH',
      body: JSON.stringify({ ids }),
    }),
  deleteDationMedia: (id: string, mediaId: number) =>
    apiFetch<void>(`/builder/dations/${id}/media/${mediaId}`, {
      method: 'DELETE',
    }),
  listInccIndices: () => apiFetch<Pick<InccIndex, 'competence' | 'value'>[]>('/builder/incc-indices'),
  updateBuilding: (id: string, data: BuildingUpdateInput) =>
    apiFetch<Building>(`/builder/buildings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  getSubdivision: (id: string) => apiFetch<SubdivisionStructure>(`/builder/buildings/${id}/lots`),
  replaceSubdivision: (id: string, data: SubdivisionStructurePayload) =>
    apiFetch<SubdivisionStructure>(`/builder/buildings/${id}/lots`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  getHouse: (id: string) => apiFetch<HouseStructure>(`/builder/buildings/${id}/house`),
  replaceHouse: (id: string, data: HouseStructurePayload) =>
    apiFetch<HouseStructure>(`/builder/buildings/${id}/house`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  getTownhouses: (id: string) => apiFetch<HouseAndLotStructure>(`/builder/buildings/${id}/townhouses`),
  replaceTownhouses: (id: string, data: HouseAndLotStructurePayload) =>
    apiFetch<HouseAndLotStructure>(`/builder/buildings/${id}/townhouses`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  getHouseAndLot: (id: string) => apiFetch<HouseAndLotStructure>(`/builder/buildings/${id}/houses`),
  replaceHouseAndLot: (id: string, data: HouseAndLotStructurePayload) =>
    apiFetch<HouseAndLotStructure>(`/builder/buildings/${id}/houses`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  replaceBuildingStructure: (id: string, data: BuildingStructurePayload) =>
    apiFetch<Building>(`/builder/buildings/${id}/structure`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  replaceBuildingUnitGrid: (id: string, data: BuildingUnitGridPayload) =>
    apiFetch<Building>(`/builder/buildings/${id}/unit-grid`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  generateBuildingDescription: (id: string) =>
    apiFetch<{ description: string }>(`/builder/buildings/${id}/generate-description`, {
      method: 'POST',
    }),
  listBuildingMedia: (buildingId: string, category?: BuildingMediaCategory) => {
    const query = category ? `?category=${category}` : ''
    return apiFetch<BuildingMedia[]>(`/builder/buildings/${buildingId}/media${query}`)
  },
  uploadBuildingMedia: (
    buildingId: string,
    file: File,
    category: BuildingMediaCategory,
    published = false,
  ) => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('category', category)
    if (published) {
      formData.append('published', '1')
    }

    return apiUpload<BuildingMedia>(`/builder/buildings/${buildingId}/media`, formData)
  },
  updateBuildingMedia: (
    buildingId: string,
    mediaId: number,
    data: { published?: boolean; sort_order?: number },
  ) =>
    apiFetch<BuildingMedia>(`/builder/buildings/${buildingId}/media/${mediaId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteBuildingMedia: (buildingId: string, mediaId: number) =>
    apiFetch<void>(`/builder/buildings/${buildingId}/media/${mediaId}`, {
      method: 'DELETE',
    }),
  fetchBuildingMediaBlob: (buildingId: string, mediaId: number) =>
    fetchAuthenticatedBlob(`/builder/buildings/${buildingId}/media/${mediaId}/file`),
  createTower: (buildingId: string, data: Partial<Tower>) =>
    apiFetch<Tower>(`/builder/buildings/${buildingId}/towers`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateTower: (buildingId: string, towerId: string, data: Partial<Tower>) =>
    apiFetch<Tower>(`/builder/buildings/${buildingId}/towers/${towerId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  listUnits: (buildingId: string) =>
    apiFetch<Unit[]>(`/builder/buildings/${buildingId}/units`),
  createUnit: (buildingId: string, data: Partial<Unit> & { amenity_ids?: number[] }) =>
    apiFetch<Unit>(`/builder/buildings/${buildingId}/units`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateUnit: (buildingId: string, unitId: string, data: Partial<Unit> & { amenity_ids?: number[] }) =>
    apiFetch<Unit>(`/builder/buildings/${buildingId}/units/${unitId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  listInvites: () => apiFetch<BrokerInvite[]>('/builder/invites'),
  createInvite: (data: CreateBrokerInviteInput) =>
    apiFetch<BrokerInvite>('/builder/invites', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  resendInvite: (id: number) =>
    apiFetch<BrokerInvite>(`/builder/invites/${id}/resend`, { method: 'POST' }),
  revokeInvite: (id: number) =>
    apiFetch<BrokerInvite>(`/builder/invites/${id}/revoke`, { method: 'POST' }),
  reactivateInvite: (id: number) =>
    apiFetch<BrokerInvite>(`/builder/invites/${id}/reactivate`, { method: 'POST' }),
  cancelInvite: (id: number) =>
    apiFetch<BrokerInvite>(`/builder/invites/${id}`, { method: 'DELETE' }),
  getInviteLink: () => apiFetch<TenantInviteLink>('/builder/invite-link'),
  regenerateInviteLink: () =>
    apiFetch<TenantInviteLink>('/builder/invite-link/regenerate', { method: 'POST' }),
  listPendingBrokers: () => apiFetch<PendingBroker[]>('/builder/pending-brokers'),
  approvePendingBroker: (id: number) =>
    apiFetch<{ id: number; approved_at: string }>(`/builder/pending-brokers/${id}/approve`, {
      method: 'POST',
    }),
  rejectPendingBroker: (id: number) =>
    apiFetch<void>(`/builder/pending-brokers/${id}/reject`, { method: 'POST' }),
  approveBuildingRequest: (id: number) =>
    apiFetch<{ id: number; building_id: string }>(`/builder/building-requests/${id}/approve`, {
      method: 'POST',
    }),
  rejectBuildingRequest: (id: number) =>
    apiFetch<void>(`/builder/building-requests/${id}/reject`, { method: 'POST' }),
  listBrokers: () => apiFetch<LinkedBroker[]>('/builder/brokers'),
  deactivateBroker: (id: number) =>
    apiFetch<{ id: number; status: 'inactive'; revoked_at: string }>(
      `/builder/brokers/${id}/deactivate`,
      { method: 'POST' },
    ),
  reactivateBroker: (id: number) =>
    apiFetch<{ id: number; status: 'active'; revoked_at: null }>(
      `/builder/brokers/${id}/reactivate`,
      { method: 'POST' },
    ),
  removeBroker: (id: number) =>
    apiFetch<void>(`/builder/brokers/${id}`, { method: 'DELETE' }),
  listBrokerBuildings: (brokerId: number) =>
    apiFetch<GrantedBuilding[]>(`/builder/brokers/${brokerId}/buildings`),
  grantBuildingAccess: (brokerId: number, buildingId: string) =>
    apiFetch(`/builder/brokers/${brokerId}/buildings`, {
      method: 'POST',
      body: JSON.stringify({ building_id: buildingId }),
    }),
  revokeBuildingAccess: (brokerId: number, buildingId: string) =>
    apiFetch<void>(`/builder/brokers/${brokerId}/buildings/${buildingId}`, {
      method: 'DELETE',
    }),
  getSignatureSettings: () => apiFetch<SignatureSettings>('/builder/signature-settings'),
  updateSignatureSettings: (data: SignatureSettingsInput) =>
    apiFetch<SignatureSettings>('/builder/signature-settings', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  listTeam: () => apiFetch<TeamMember[]>('/builder/team'),
  createTeamMember: (data: {
    name: string
    email: string
    password: string
    permissions: string[]
  }) =>
    apiFetch<TeamMember>('/builder/team', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateTeamMember: (
    id: number,
    data: { name?: string; password?: string; permissions?: string[] },
  ) =>
    apiFetch<TeamMember>(`/builder/team/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteTeamMember: (id: number) =>
    apiFetch<void>(`/builder/team/${id}`, { method: 'DELETE' }),
  listReservations: () => apiFetch<BuilderReservationListItem[]>('/builder/reservations'),
  moveReservationKanban: (
    reservationId: number,
    column: ReservationKanbanColumn,
    reason?: string,
  ) =>
    apiFetch<BuilderReservationListItem>(`/builder/reservations/${reservationId}/kanban`, {
      method: 'PATCH',
      body: JSON.stringify({ column, reason: reason?.trim() || undefined }),
    }),
  pendingRepliesCount: () =>
    apiFetch<ReservationPendingRepliesCount>('/builder/reservations/pending-replies-count'),
  pendingActionsCount: () =>
    apiFetch<ReservationPendingActionCount>('/builder/reservations/pending-actions-count'),
  cancelReservation: (reservationId: number, reason: string) =>
    apiFetch<void>(`/builder/reservations/${reservationId}`, {
      method: 'DELETE',
      body: JSON.stringify({ reason: reason.trim() }),
    }),
  listReservationMessages: (reservationId: number) =>
    apiFetch<ReservationMessage[]>(`/builder/reservations/${reservationId}/messages`),
  replyReservation: (reservationId: number, body: string) =>
    apiFetch<ReservationMessage>(`/builder/reservations/${reservationId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),
  getReservationTimeline: (reservationId: number) =>
    apiFetch<ReservationTimeline>(`/builder/reservations/${reservationId}/timeline`),
  resendProposalSignatureLinks: (reservationId: number, role?: 'builder' | 'broker' | 'buyer') =>
    apiFetch<{ notified: number }>(`/builder/reservations/${reservationId}/proposal/signature-links`, {
      method: 'POST',
      body: JSON.stringify(role ? { role } : {}),
    }),
  resendContractSignatureLinks: (reservationId: number, signerKey?: string) =>
    apiFetch<{ notified: number }>(`/builder/reservations/${reservationId}/contract/signature-links`, {
      method: 'POST',
      body: JSON.stringify(signerKey ? { signer_key: signerKey } : {}),
    }),
  decideReservationProposal: (
    reservationId: number,
    decision: ProposalDecision,
    decisionNote?: string,
  ) =>
    apiFetch<{ status: string; proposal: ReservationProposal }>(
      `/builder/reservations/${reservationId}/proposal/decision`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          decision,
          decision_note: decisionNote?.trim() || undefined,
        }),
      },
    ),
  acceptReservationProposal: (
    reservationId: number,
    signedFile: File,
    decisionNote?: string,
  ) => {
    const formData = new FormData()
    formData.append('decision', 'accepted')
    formData.append('signed_file', signedFile)
    if (decisionNote?.trim()) {
      formData.append('decision_note', decisionNote.trim())
    }

    return apiUpload<{ status: string; proposal: ReservationProposal }>(
      `/builder/reservations/${reservationId}/proposal/decision`,
      formData,
    )
  },
  approveDepositProof: (reservationId: number) =>
    apiFetch<{ status: string }>(
      `/builder/reservations/${reservationId}/deposit-proof/approve`,
      { method: 'PATCH' },
    ),
  extendReservationHold: (reservationId: number, hours = 48) =>
    apiFetch<{ status: string; expires_at: string | null }>(
      `/builder/reservations/${reservationId}/hold/extend`,
      {
        method: 'PATCH',
        body: JSON.stringify({ hours }),
      },
    ),
  dropReservationHold: (reservationId: number, reason?: string) =>
    apiFetch<void>(`/builder/reservations/${reservationId}/hold/drop`, {
      method: 'POST',
      body: JSON.stringify({ reason: reason?.trim() || undefined }),
    }),
  uploadBuilderSignedContract: (
    reservationId: number,
    file: File,
    witnesses: { witness1UserId: number; witness2UserId: number },
  ) => {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('witness_1_user_id', String(witnesses.witness1UserId))
    formData.append('witness_2_user_id', String(witnesses.witness2UserId))

    return apiUpload<{ status: string; attachment: ReservationAttachment }>(
      `/builder/reservations/${reservationId}/contract/signed`,
      formData,
    )
  },
  listWitnessCandidates: (reservationId: number) =>
    apiFetch<ReservationWitnessCandidate[]>(
      `/builder/reservations/${reservationId}/contract/witness-candidates`,
    ),
  assignReservationWitnesses: (
    reservationId: number,
    witnesses: { witness1UserId: number; witness2UserId: number },
  ) =>
    apiFetch<{ status: string; witnesses: ReservationWitness[] }>(
      `/builder/reservations/${reservationId}/contract/witnesses`,
      {
        method: 'PUT',
        body: JSON.stringify({
          witness_1_user_id: witnesses.witness1UserId,
          witness_2_user_id: witnesses.witness2UserId,
        }),
      },
    ),
  signAsWitness: (reservationId: number, slot: number) =>
    apiFetch<{ status: string; witnesses: ReservationWitness[] }>(
      `/builder/reservations/${reservationId}/contract/witnesses/${slot}/sign`,
      { method: 'POST' },
    ),
  validateSignedContract: (reservationId: number, note?: string) =>
    apiFetch<{ status: string; unit_status: string }>(
      `/builder/reservations/${reservationId}/contract/validate`,
      {
        method: 'PATCH',
        body: JSON.stringify({ note: note?.trim() || undefined }),
      },
    ),
  listContractVariables: () => apiFetch<ContractSystemVariable[]>('/builder/contract-variables'),
  listContractTemplates: () => apiFetch<ContractTemplate[]>('/builder/contract-templates'),
  createContractTemplate: (data: {
    name: string
    body_markdown: string
    custom_variables?: ContractCustomVariable[]
    is_active?: boolean
  }) =>
    apiFetch<ContractTemplate>('/builder/contract-templates', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateContractTemplate: (
    id: number,
    data: Partial<{
      name: string
      body_markdown: string
      custom_variables: ContractCustomVariable[]
      is_active: boolean
    }>,
  ) =>
    apiFetch<ContractTemplate>(`/builder/contract-templates/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteContractTemplate: (id: number) =>
    apiFetch<void>(`/builder/contract-templates/${id}`, { method: 'DELETE' }),
  listIssueContractTemplates: (reservationId: number) =>
    apiFetch<Array<{ id: number; name: string }>>(
      `/builder/reservations/${reservationId}/contract/templates`,
    ),
  getContractReview: (reservationId: number) =>
    apiFetch<ContractReview>(`/builder/reservations/${reservationId}/contract/review`),
  updateContractReview: (
    reservationId: number,
    data: { template_id?: number; body?: string },
  ) =>
    apiFetch<ContractReview>(`/builder/reservations/${reservationId}/contract/review`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  acceptContractReview: (reservationId: number) =>
    apiFetch<{ status: string }>(`/builder/reservations/${reservationId}/contract/accept`, {
      method: 'POST',
    }),
  previewContractIssue: (reservationId: number, templateId: number) =>
    apiFetch<ContractIssuePreview>(
      `/builder/reservations/${reservationId}/contract/preview?template_id=${templateId}`,
    ),
  issueContract: (
    reservationId: number,
    data: {
      contract_template_id: number
      values: Record<string, string>
      final_price_brl: number
    },
  ) =>
    apiFetch<ContractIssueResult>(`/builder/reservations/${reservationId}/contract/issue`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  listIssueProposalTemplates: (reservationId: number) =>
    apiFetch<Array<{ id: number; name: string }>>(
      `/builder/reservations/${reservationId}/proposal/templates`,
    ),
  previewProposalIssue: (reservationId: number, templateId: number) =>
    apiFetch<ProposalIssuePreview>(
      `/builder/reservations/${reservationId}/proposal/preview?template_id=${templateId}`,
    ),
  issueProposal: (
    reservationId: number,
    data: {
      proposal_template_id: number
      values: Record<string, string>
      final_price_brl?: number
    },
  ) =>
    apiFetch<ProposalIssueResult>(`/builder/reservations/${reservationId}/proposal/issue`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  listActivity: (params: ActivityListParams) =>
    apiFetch<Paginated<UserActivityEvent>>(
      `/builder/activity${toQueryString({
        from: params.from,
        to: params.to,
        user_id: params.user_id,
        page: params.page,
      })}`,
    ),
  listActivityMembers: () => apiFetch<ActivityMember[]>('/builder/activity/members'),
  previewTenantAdminSetup: (token: string) =>
    apiFetch<TenantAdminSetupPreview>(
      `/builder/setup/preview?token=${encodeURIComponent(token)}`,
      {},
      false,
    ),
  acceptTenantAdminSetup: (data: { token: string; name: string; password: string }) =>
    apiFetch<LoginResponse>(
      '/builder/setup/accept',
      { method: 'POST', body: JSON.stringify(data) },
      false,
    ),
}

export const brokerApi = {
  getProfile: () => apiFetch<BrokerProfile>('/broker/profile'),
  listUnits: () => apiFetch<Unit[]>('/broker/units'),
  listReservations: () => apiFetch<BuilderReservationListItem[]>('/broker/reservations'),
  moveReservationKanban: (
    reservationId: number,
    column: ReservationKanbanColumn,
    reason?: string,
  ) =>
    apiFetch<BuilderReservationListItem>(`/broker/reservations/${reservationId}/kanban`, {
      method: 'PATCH',
      body: JSON.stringify({ column, reason: reason?.trim() || undefined }),
    }),
  pendingRepliesCount: () =>
    apiFetch<ReservationPendingRepliesCount>('/broker/reservations/pending-replies-count'),
  pendingActionsCount: () =>
    apiFetch<ReservationPendingActionCount>('/broker/reservations/pending-actions-count'),
  lookupBuyer: async (document: string, signal?: AbortSignal) => {
    try {
      return await apiFetch<BrokerBuyer>(
        `/broker/buyers?${new URLSearchParams({ document }).toString()}`,
        { signal },
      )
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 404) {
        return null
      }

      throw error
    }
  },
  listClients: (query?: string) => {
    const term = query?.trim()
    const path = term
      ? `/broker/clients?${new URLSearchParams({ q: term }).toString()}`
      : '/broker/clients'

    return apiFetch<BrokerClient[]>(path)
  },
  createClient: (data: { name: string; phone: string; email?: string }) =>
    apiFetch<BrokerClient>('/broker/clients', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  createReservation: (unitId: string, clientId: number, observations?: string) =>
    apiFetch<Reservation>('/broker/reservations', {
      method: 'POST',
      body: JSON.stringify({
        unit_id: unitId,
        client_id: clientId,
        observations: observations?.trim() || undefined,
      }),
    }),
  createDraft: (unitId: string, garageUnitIds: string[] = []) =>
    apiFetch<Reservation>('/broker/reservations/draft', {
      method: 'POST',
      body: JSON.stringify({
        unit_id: unitId,
        garage_unit_ids: garageUnitIds,
      }),
    }),
  createPreHold: (unitId: string, garageUnitIds: string[] = []) =>
    apiFetch<Reservation>('/broker/reservations/pre-hold', {
      method: 'POST',
      body: JSON.stringify({
        unit_id: unitId,
        garage_unit_ids: garageUnitIds,
      }),
    }),
  attachPreHoldClient: (reservationId: number, clientId: number, observations?: string) =>
    apiFetch<Reservation>(`/broker/reservations/${reservationId}/pre-hold`, {
      method: 'PATCH',
      body: JSON.stringify({
        client_id: clientId,
        observations: observations?.trim() || undefined,
      }),
    }),
  listReservationProposalTemplates: (reservationId: number) =>
    apiFetch<BrokerProposalTemplate[]>(`/broker/reservations/${reservationId}/proposal/templates`),
  uploadReservationDocuments: (reservationId: number, files: File[]) => {
    const formData = new FormData()

    for (const file of files) {
      formData.append('files[]', file)
    }

    return apiUpload<{ attachments: ReservationAttachment[] }>(
      `/broker/reservations/${reservationId}/attachments`,
      formData,
    )
  },
  submitReservationProposal: (reservationId: number, data: ReservationProposalInput, files: File[]) => {
    const formData = new FormData()

    formData.append('client_name', data.client_name)
    formData.append('client_phone', data.client_phone)
    formData.append('party_kind', data.party_kind)
    formData.append('client_cpf', data.client_cpf)
    formData.append('address', data.address)
    formData.append('city', data.city)
    formData.append('state', data.state)
    formData.append('zip', data.zip)
    formData.append('payment_terms', data.payment_terms)
    formData.append('deposit_kind', data.deposit_kind)

    if (data.client_email) {
      formData.append('client_email', data.client_email)
    }

    if (data.client_rg) {
      formData.append('client_rg', data.client_rg)
    }

    if (data.marital_status) {
      formData.append('marital_status', data.marital_status)
    }

    if (data.nationality) {
      formData.append('nationality', data.nationality)
    }

    if (data.profession) {
      formData.append('profession', data.profession)
    }

    if (data.spouse_name) {
      formData.append('spouse_name', data.spouse_name)
    }

    if (data.spouse_cpf) {
      formData.append('spouse_cpf', data.spouse_cpf)
    }

    if (data.commercial_terms?.description) {
      formData.append('commercial_terms[description]', data.commercial_terms.description)
    }

    data.commercial_terms?.reinforcements.forEach((row, index) => {
      formData.append(`commercial_terms[reinforcements][${index}][amount]`, row.amount ?? '')
      formData.append(`commercial_terms[reinforcements][${index}][due_on]`, row.due_on ?? '')
    })

    data.commercial_terms?.dations.forEach((line, index) => {
      formData.append(`commercial_terms[dations][${index}]`, line)
    })

    for (const file of files) {
      formData.append('files[]', file)
    }

    return apiUpload<Reservation & { proposal?: ReservationProposal }>(
      `/broker/reservations/${reservationId}/proposal`,
      formData,
    )
  },
  returnSignedProposal: (reservationId: number, signedFile: File) => {
    const formData = new FormData()
    formData.append('signed_file', signedFile)

    return apiUpload<Reservation & { proposal?: ReservationProposal }>(
      `/broker/reservations/${reservationId}/proposal/signed`,
      formData,
    )
  },
  uploadDepositProof: (reservationId: number, file: File) => {
    const formData = new FormData()
    formData.append('file', file)

    return apiUpload<{ status: string; attachment: ReservationAttachment }>(
      `/broker/reservations/${reservationId}/deposit-proof`,
      formData,
    )
  },
  submitContractData: (
    reservationId: number,
    data: ReservationContractDataInput,
    files: File[],
  ) => {
    const formData = new FormData()

    for (const [key, value] of Object.entries(data)) {
      formData.append(key, value)
    }

    for (const file of files) {
      formData.append('files[]', file)
    }

    return apiUpload<{ status: string; attachments: ReservationAttachment[] }>(
      `/broker/reservations/${reservationId}/contract-data`,
      formData,
    )
  },
  markContractGovSigned: (reservationId: number, note?: string) =>
    apiFetch<{ status: string }>(`/broker/reservations/${reservationId}/contract/gov`, {
      method: 'POST',
      body: JSON.stringify({ note: note?.trim() || undefined }),
    }),
  uploadSignedContract: (reservationId: number, file: File) => {
    const formData = new FormData()
    formData.append('file', file)

    return apiUpload<{ status: string; attachment: ReservationAttachment }>(
      `/broker/reservations/${reservationId}/contract/signed`,
      formData,
    )
  },
  releasePreHold: (reservationId: number) =>
    apiFetch<void>(`/broker/reservations/${reservationId}/pre-hold`, { method: 'DELETE' }),
  cancelReservation: (reservationId: number, reason: string) =>
    apiFetch<void>(`/broker/reservations/${reservationId}`, {
      method: 'DELETE',
      body: JSON.stringify({ reason: reason.trim() }),
    }),
  listReservationMessages: (reservationId: number) =>
    apiFetch<ReservationMessage[]>(`/broker/reservations/${reservationId}/messages`),
  replyReservation: (reservationId: number, body: string) =>
    apiFetch<ReservationMessage>(`/broker/reservations/${reservationId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    }),
  resendProposalSignatureLinks: (reservationId: number, role?: 'builder' | 'broker' | 'buyer') =>
    apiFetch<{ notified: number }>(`/broker/reservations/${reservationId}/proposal/signature-links`, {
      method: 'POST',
      body: JSON.stringify(role ? { role } : {}),
    }),
  resendContractSignatureLinks: (reservationId: number, signerKey?: string) =>
    apiFetch<{ notified: number }>(`/broker/reservations/${reservationId}/contract/signature-links`, {
      method: 'POST',
      body: JSON.stringify(signerKey ? { signer_key: signerKey } : {}),
    }),
  getReservationTimeline: (reservationId: number) =>
    apiFetch<ReservationTimeline>(`/broker/reservations/${reservationId}/timeline`),
  listActivity: (params: ActivityListParams) =>
    apiFetch<Paginated<UserActivityEvent>>(
      `/broker/activity${toQueryString({
        from: params.from,
        to: params.to,
        tenant_id: params.tenant_id,
        page: params.page,
      })}`,
    ),
  previewInvite: (token: string) =>
    apiFetch<BrokerInvitePreview>(
      `/broker/invites/preview?token=${encodeURIComponent(token)}`,
      {},
      false,
    ),
  acceptInvite: (data: { token: string; name?: string; email?: string; password?: string }) =>
    apiFetch<LoginResponse>('/broker/invites/accept', {
      method: 'POST',
      body: JSON.stringify(data),
    }, false),
  previewJoinLink: (token: string) =>
    apiFetch<BrokerJoinPreview>(
      `/broker/join/preview?token=${encodeURIComponent(token)}`,
      {},
      false,
    ),
  registerViaJoinLink: (data: {
    token: string
    name: string
    phone: string
    email: string
    password: string
  }) =>
    apiFetch<{
      email_confirmation_required: boolean
      pending_approval: boolean
      message: string
    }>('/broker/join/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }, false),
  resendIndividualInviteFromJoin: (data: {
    token: string
    email: string
    phone: string
  }) =>
    apiFetch<{ channel: string; message: string }>('/broker/join/resend-individual-invite', {
      method: 'POST',
      body: JSON.stringify(data),
    }, false),
  listBuildingMedia: (buildingId: string) =>
    apiFetch<BuildingMedia[]>(`/broker/buildings/${buildingId}/media`),
  fetchBuildingMediaBlob: (buildingId: string, mediaId: number) =>
    fetchAuthenticatedBlob(`/broker/buildings/${buildingId}/media/${mediaId}/file`),
  buildingMap: (buildingId: string) =>
    apiFetch<BuildingMapPoint>(`/broker/buildings/${buildingId}/map`),
}

export type PublicCheapestUnit = {
  code: string
  price: string | null
  price_base?: string | null
  price_competence?: string | null
  price_incc_current?: string | null
  area_m2: string | null
  floor: number | null
}

export type PublicCoverImage = CoverImage

export type PublicBuildingListItem = Pick<
  Building,
  'id' | 'slug' | 'name' | 'description' | 'city' | 'state' | 'seo_title' | 'seo_description' | 'units_count'
> & {
  cheapest_unit: PublicCheapestUnit | null
  cover_image: PublicCoverImage | null
}

export function publicMediaUrl(relativeUrl: string): string {
  const base = API_URL.replace(/\/$/, '')
  const path = relativeUrl.startsWith('/') ? relativeUrl : `/${relativeUrl}`

  return `${base}${path}`
}

export const adminApi = {
  listTenants: (params?: { per_page?: number }) =>
    apiFetch<Paginated<Tenant>>(`/admin/tenants${toQueryString({ per_page: params?.per_page })}`),
  getTenant: (id: number) => apiFetch<TenantDetail>(`/admin/tenants/${id}`),
  createTenant: (data: CreateTenantInput) => {
    if (data.logo) {
      const formData = new FormData()
      formData.set('name', data.name)
      formData.set('email', data.email)
      if (data.slug) {
        formData.set('slug', data.slug)
      }
      if (typeof data.active === 'boolean') {
        formData.set('active', data.active ? '1' : '0')
      }
      formData.set('logo', data.logo)

      return apiSubmitForm<Tenant>('/admin/tenants', formData)
    }

    return apiFetch<Tenant>('/admin/tenants', {
      method: 'POST',
      body: JSON.stringify({
        name: data.name,
        email: data.email,
        ...(data.slug ? { slug: data.slug } : {}),
        ...(typeof data.active === 'boolean' ? { active: data.active } : {}),
      }),
    })
  },
  updateTenant: (id: number, data: Partial<Tenant>) =>
    apiFetch<Tenant>(`/admin/tenants/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  listTenantUsers: (tenantId: number) =>
    apiFetch<TenantBuilderUser[]>(`/admin/tenants/${tenantId}/users`),
  impersonateTenant: (tenantId: number, userId: number) =>
    apiFetch<ImpersonationResponse>(`/admin/tenants/${tenantId}/impersonate`, {
      method: 'POST',
      body: JSON.stringify({ user_id: userId }),
    }),
  listAmenities: () => apiFetch<Amenity[]>('/admin/amenities'),
  createAmenity: (data: { name: string; slug?: string; active?: boolean }) =>
    apiFetch<Amenity>('/admin/amenities', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateAmenity: (id: number, data: Partial<Pick<Amenity, 'name' | 'active'>>) =>
    apiFetch<Amenity>(`/admin/amenities/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  listInccIndices: () => apiFetch<InccIndex[]>('/admin/incc-indices'),
  createInccIndex: (data: { competence: string; value: number }) =>
    apiFetch<InccIndex>('/admin/incc-indices', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateInccIndex: (id: number, data: { competence?: string; value?: number }) =>
    apiFetch<InccIndex>(`/admin/incc-indices/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  getInccHint: () => apiFetch<InccHint>('/admin/incc-indices/hint'),
  listActivity: (params: ActivityListParams) =>
    apiFetch<Paginated<UserActivityEvent>>(
      `/admin/activity${toQueryString({
        from: params.from,
        to: params.to,
        user_id: params.user_id,
        tenant_id: params.tenant_id,
        action: params.action,
        page: params.page,
      })}`,
    ),
  exportActivity: (params: ActivityListParams) =>
    fetchAuthenticatedBlob(
      `/admin/activity/export${toQueryString({
        from: params.from,
        to: params.to,
        user_id: params.user_id,
        tenant_id: params.tenant_id,
        action: params.action,
      })}`,
    ),
}

export const publicApi = {
  listBuildings: () => apiFetch<PublicBuildingListItem[]>('/public/buildings', {}, false),
  getBuilding: (slug: string) =>
    apiFetch<Building & { units?: Unit[] }>(`/public/buildings/${slug}`, {}, false),
}
