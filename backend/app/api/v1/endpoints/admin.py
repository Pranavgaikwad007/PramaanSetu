"""Administrative governance and blockchain transaction monitoring contracts (fail-closed)."""

from uuid import UUID

from fastapi import APIRouter

from app.api.dependencies import CurrentUser
from app.core.exceptions import NotImplementedPhaseError
from app.schemas.common import ErrorEnvelope, MessageResponse
from app.schemas.domain import (
    BlockchainTransactionOut,
    InstitutionDecisionRequest,
    InstitutionOut,
)

router = APIRouter(tags=["administration"])


@router.get(
    "/admin/institutions",
    response_model=list[InstitutionOut],
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="List institutions for governance review (Phases 3 and 8)",
)
def admin_list_institutions(current_user: CurrentUser) -> list[InstitutionOut]:
    raise NotImplementedPhaseError("Admin institution review requires Phases 3 and 8.")


@router.post(
    "/admin/institutions/{institution_id}/approve",
    response_model=InstitutionOut,
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="Approve healthcare institution (Phases 5 and 8)",
)
def admin_approve_institution(institution_id: UUID, current_user: CurrentUser) -> InstitutionOut:
    raise NotImplementedPhaseError("Institution approval requires Phases 5 and 8.")


@router.post(
    "/admin/institutions/{institution_id}/reject",
    response_model=InstitutionOut,
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="Reject healthcare institution application (Phase 8)",
)
def admin_reject_institution(
    institution_id: UUID,
    _payload: InstitutionDecisionRequest,
    current_user: CurrentUser,
) -> InstitutionOut:
    raise NotImplementedPhaseError("Institution rejection requires Phase 8.")


@router.post(
    "/admin/institutions/{institution_id}/revoke",
    response_model=InstitutionOut,
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="Revoke institution authorization (Phases 5 and 8)",
)
def admin_revoke_institution(
    institution_id: UUID,
    _payload: InstitutionDecisionRequest,
    current_user: CurrentUser,
) -> InstitutionOut:
    raise NotImplementedPhaseError("Institution revocation requires Phases 5 and 8.")


@router.get(
    "/admin/analytics",
    response_model=MessageResponse,
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="Platform analytics overview (Phase 8)",
)
def admin_analytics(current_user: CurrentUser) -> MessageResponse:
    raise NotImplementedPhaseError("Administrative analytics require Phase 8.")


@router.get(
    "/blockchain/transactions",
    response_model=list[BlockchainTransactionOut],
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="Monitor blockchain transactions (Phases 5 and 8)",
)
def list_blockchain_transactions(current_user: CurrentUser) -> list[BlockchainTransactionOut]:
    raise NotImplementedPhaseError("Blockchain transaction monitoring requires Phase 5.")


@router.post(
    "/blockchain/transactions/{tx_id}/retry",
    response_model=BlockchainTransactionOut,
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="Retry failed blockchain transaction (Phase 5)",
)
def retry_blockchain_transaction(
    tx_id: UUID,
    current_user: CurrentUser,
) -> BlockchainTransactionOut:
    raise NotImplementedPhaseError("Blockchain transaction retries require Phase 5.")
