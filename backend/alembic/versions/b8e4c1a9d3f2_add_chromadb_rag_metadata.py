"""add_chromadb_rag_metadata

Revision ID: b8e4c1a9d3f2
Revises: ad3fe4fcfff7
Create Date: 2026-12-06 23:40:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b8e4c1a9d3f2"
down_revision: Union[str, Sequence[str], None] = "ad3fe4fcfff7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add ChromaDB metadata, tenant isolation, and duplicate-prevention columns."""
    with op.batch_alter_table("document_knowledge", schema=None) as batch_op:
        batch_op.add_column(sa.Column("TenantId", sa.String(length=100), nullable=False, server_default="default"))
        batch_op.add_column(sa.Column("ContentHash", sa.String(length=64), nullable=True))
        batch_op.add_column(sa.Column("ChromaCollection", sa.String(length=100), nullable=True))
        batch_op.add_column(sa.Column("LastIndexedDate", sa.DateTime(), nullable=True))
        batch_op.create_index(batch_op.f("ix_document_knowledge_TenantId"), ["TenantId"], unique=False)
        batch_op.create_index(batch_op.f("ix_document_knowledge_ContentHash"), ["ContentHash"], unique=False)

    with op.batch_alter_table("document_chunks", schema=None) as batch_op:
        batch_op.add_column(sa.Column("RfpId", sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column("TenantId", sa.String(length=100), nullable=False, server_default="default"))
        batch_op.add_column(sa.Column("ChromaId", sa.String(length=128), nullable=True))
        batch_op.create_index(batch_op.f("ix_document_chunks_RfpId"), ["RfpId"], unique=False)
        batch_op.create_index(batch_op.f("ix_document_chunks_TenantId"), ["TenantId"], unique=False)
        batch_op.create_index(batch_op.f("ix_document_chunks_ChromaId"), ["ChromaId"], unique=True)


def downgrade() -> None:
    """Remove ChromaDB metadata columns."""
    with op.batch_alter_table("document_chunks", schema=None) as batch_op:
        batch_op.drop_index(batch_op.f("ix_document_chunks_ChromaId"))
        batch_op.drop_index(batch_op.f("ix_document_chunks_TenantId"))
        batch_op.drop_index(batch_op.f("ix_document_chunks_RfpId"))
        batch_op.drop_column("ChromaId")
        batch_op.drop_column("TenantId")
        batch_op.drop_column("RfpId")

    with op.batch_alter_table("document_knowledge", schema=None) as batch_op:
        batch_op.drop_index(batch_op.f("ix_document_knowledge_ContentHash"))
        batch_op.drop_index(batch_op.f("ix_document_knowledge_TenantId"))
        batch_op.drop_column("LastIndexedDate")
        batch_op.drop_column("ChromaCollection")
        batch_op.drop_column("ContentHash")
        batch_op.drop_column("TenantId")
