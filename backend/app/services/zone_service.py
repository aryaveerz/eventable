"""
Zone service for zone hierarchy management.

Zones organize event venues into a tree structure. This service handles
zone creation, retrieval, updates, and hierarchical operations like
building trees and reordering.
"""

from typing import List, Dict
from datetime import datetime
from app.database import supabase
from app.models.zone import (
    ZoneCreate,
    ZoneUpdate,
    ZoneResponse,
    ZoneWithChildren,
    ZoneTreeResponse,
    ZoneReorderRequest,
)
from app.models.user import UserResponse
from app.services.event_service import EventService
from app.utils.exceptions import (
    ResourceNotFoundError,
    ValidationError,
    DatabaseError,
)


class ZoneService:
    """Service class for zone operations."""
    
    @staticmethod
    async def create_zone(
        event_id: str,
        zone_data: ZoneCreate,
        user: UserResponse
    ) -> ZoneResponse:
        """
        Create a new zone for an event.
        
        Business rules:
        - Zone must belong to an event the user has access to
        - If parent_zone_id is provided, parent must exist and belong to same event
        - Cannot create circular references (zone as its own parent)
        
        Args:
            event_id: Event UUID
            zone_data: Zone creation data
            user: Authenticated user
        
        Returns:
            Created zone
        
        Raises:
            ResourceNotFoundError: Event or parent zone not found
            ValidationError: Invalid zone data or circular reference
        """
        try:
            # Verify user has access to event
            await EventService.get_event(event_id, user)
            
            # If parent_zone_id is provided, verify it exists and belongs to this event
            if zone_data.parent_zone_id:
                parent_zone = supabase.table("zones")\
                    .select("id, event_id")\
                    .eq("id", zone_data.parent_zone_id)\
                    .single()\
                    .execute()
                
                if not parent_zone.data:
                    raise ResourceNotFoundError("Parent zone", zone_data.parent_zone_id)
                
                if parent_zone.data["event_id"] != event_id:
                    raise ValidationError(
                        "Parent zone must belong to the same event"
                    )
            
            # Prepare insert data
            insert_data = {
                **zone_data.model_dump(),
                "event_id": event_id,
                "created_at": datetime.utcnow().isoformat(),
                "updated_at": datetime.utcnow().isoformat(),
            }
            
            # Insert into database
            response = supabase.table("zones").insert(insert_data).execute()
            
            if not response.data:
                raise DatabaseError("Failed to create zone")
            
            return ZoneResponse(**response.data[0])
        
        except (ResourceNotFoundError, ValidationError, DatabaseError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to create zone: {str(e)}")
    
    @staticmethod
    async def get_zone(zone_id: str, user: UserResponse) -> ZoneResponse:
        """
        Get zone by ID with access check.
        
        Verifies user has access to the event this zone belongs to.
        
        Args:
            zone_id: Zone UUID
            user: Authenticated user
        
        Returns:
            Zone data
        
        Raises:
            ResourceNotFoundError: Zone not found or access denied
        """
        try:
            # Get zone
            response = supabase.table("zones")\
                .select("*")\
                .eq("id", zone_id)\
                .single()\
                .execute()
            
            if not response.data:
                raise ResourceNotFoundError("Zone", zone_id)
            
            zone_data = response.data
            
            # Verify user has access to the event
            await EventService.get_event(zone_data["event_id"], user)
            
            return ZoneResponse(**zone_data)
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to fetch zone: {str(e)}")
    
    @staticmethod
    async def list_zones(event_id: str, user: UserResponse) -> List[ZoneResponse]:
        """
        List all zones for an event (flat list).
        
        Returns zones ordered by display_order. For hierarchical view,
        use get_zone_tree instead.
        
        Args:
            event_id: Event UUID
            user: Authenticated user
        
        Returns:
            List of zones ordered by display_order
        """
        try:
            # Verify user has access to event
            await EventService.get_event(event_id, user)
            
            # Get all zones for event
            response = supabase.table("zones")\
                .select("*")\
                .eq("event_id", event_id)\
                .order("display_order")\
                .execute()
            
            return [ZoneResponse(**zone) for zone in response.data]
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to list zones: {str(e)}")
    
    @staticmethod
    async def get_zone_tree(event_id: str, user: UserResponse) -> ZoneTreeResponse:
        """
        Get zones as a hierarchical tree structure.
        
        Builds a tree from parent-child relationships. Root zones (no parent)
        are at the top level, with children nested recursively.
        
        Args:
            event_id: Event UUID
            user: Authenticated user
        
        Returns:
            Tree structure with nested zones
        """
        try:
            # Get all zones for event
            zones = await ZoneService.list_zones(event_id, user)
            
            # Build tree structure
            zones_by_id: Dict[str, ZoneWithChildren] = {}
            root_zones: List[ZoneWithChildren] = []
            
            # First pass: Create ZoneWithChildren objects
            for zone in zones:
                zone_with_children = ZoneWithChildren(
                    **zone.model_dump(),
                    children=[]
                )
                zones_by_id[zone.id] = zone_with_children
            
            # Second pass: Build parent-child relationships
            for zone in zones:
                zone_with_children = zones_by_id[zone.id]
                
                if zone.parent_zone_id and zone.parent_zone_id in zones_by_id:
                    # Add to parent's children
                    parent = zones_by_id[zone.parent_zone_id]
                    parent.children.append(zone_with_children)
                else:
                    # Root zone (no parent or parent not found)
                    root_zones.append(zone_with_children)
            
            return ZoneTreeResponse(
                event_id=event_id,
                zones=root_zones,
                total_zones=len(zones)
            )
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to build zone tree: {str(e)}")
    
    @staticmethod
    async def update_zone(
        zone_id: str,
        zone_data: ZoneUpdate,
        user: UserResponse
    ) -> ZoneResponse:
        """
        Update zone fields.
        
        Only updates non-None fields (PATCH semantics).
        
        Args:
            zone_id: Zone UUID
            zone_data: Fields to update
            user: Authenticated user
        
        Returns:
            Updated zone
        
        Raises:
            ResourceNotFoundError: Zone not found
            ValidationError: Invalid update (e.g., circular reference)
        """
        try:
            # Verify zone exists and user has access
            existing_zone = await ZoneService.get_zone(zone_id, user)
            
            # Prepare update data
            update_data = {
                k: v for k, v in zone_data.model_dump().items()
                if v is not None
            }
            
            if not update_data:
                return existing_zone
            
            # If updating parent_zone_id, verify new parent exists and prevent circular refs
            if "parent_zone_id" in update_data:
                new_parent_id = update_data["parent_zone_id"]
                
                if new_parent_id:
                    # Cannot set zone as its own parent
                    if new_parent_id == zone_id:
                        raise ValidationError("Zone cannot be its own parent")
                    
                    # Verify new parent exists and belongs to same event
                    parent = supabase.table("zones")\
                        .select("id, event_id, parent_zone_id")\
                        .eq("id", new_parent_id)\
                        .single()\
                        .execute()
                    
                    if not parent.data:
                        raise ResourceNotFoundError("Parent zone", new_parent_id)
                    
                    if parent.data["event_id"] != existing_zone.event_id:
                        raise ValidationError("Parent zone must belong to the same event")
                    
                    # Walk ancestor chain from new_parent_id up to root to detect cycles
                    visited = {zone_id, new_parent_id}
                    ancestor_id = parent.data.get("parent_zone_id")
                    while ancestor_id:
                        if ancestor_id == zone_id:
                            raise ValidationError("Circular zone hierarchy detected")
                        if ancestor_id in visited:
                            break
                        visited.add(ancestor_id)
                        ancestor = supabase.table("zones")\
                            .select("id, parent_zone_id")\
                            .eq("id", ancestor_id)\
                            .single()\
                            .execute()
                        if not ancestor.data:
                            break
                        ancestor_id = ancestor.data.get("parent_zone_id")
            
            # Add updated timestamp
            update_data["updated_at"] = datetime.utcnow().isoformat()
            
            # Update in database
            response = supabase.table("zones")\
                .update(update_data)\
                .eq("id", zone_id)\
                .execute()
            
            if not response.data:
                raise DatabaseError("Failed to update zone")
            
            return ZoneResponse(**response.data[0])
        
        except (ResourceNotFoundError, ValidationError, DatabaseError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to update zone: {str(e)}")
    
    @staticmethod
    async def delete_zone(zone_id: str, user: UserResponse) -> None:
        """
        Delete zone and all children (cascade).
        
        When a zone is deleted, all child zones are also deleted due to
        CASCADE foreign key constraint. All requirements in deleted zones
        are also cascade deleted.
        
        Args:
            zone_id: Zone UUID
            user: Authenticated user
        
        Raises:
            ResourceNotFoundError: Zone not found
        """
        try:
            # Verify zone exists and user has access
            await ZoneService.get_zone(zone_id, user)
            
            # Delete from database (cascade deletes children)
            supabase.table("zones").delete().eq("id", zone_id).execute()
        
        except (ResourceNotFoundError, ValidationError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to delete zone: {str(e)}")
    
    @staticmethod
    async def reorder_zones(
        event_id: str,
        reorder_data: ZoneReorderRequest,
        user: UserResponse
    ) -> List[ZoneResponse]:
        """
        Reorder zones by updating display_order.
        
        Takes a list of zone IDs in the desired order and updates the
        display_order field for each zone to match the new sequence.
        
        Args:
            event_id: Event UUID
            reorder_data: List of zone IDs in desired order
            user: Authenticated user
        
        Returns:
            Updated zones in new order
        
        Raises:
            ResourceNotFoundError: Event or zone not found
            ValidationError: Zone doesn't belong to event
        """
        try:
            # Verify user has access to event
            await EventService.get_event(event_id, user)
            
            # Get all zones for event to verify they exist
            existing_zones = await ZoneService.list_zones(event_id, user)
            existing_zone_ids = {zone.id for zone in existing_zones}
            
            # Verify all zone IDs exist and belong to this event
            for zone_id in reorder_data.zone_ids:
                if zone_id not in existing_zone_ids:
                    raise ValidationError(
                        f"Zone {zone_id} not found or doesn't belong to this event"
                    )
            
            # Update display_order for each zone
            updated_zones = []
            for index, zone_id in enumerate(reorder_data.zone_ids):
                update_data = {
                    "display_order": index,
                    "updated_at": datetime.utcnow().isoformat()
                }
                
                response = supabase.table("zones")\
                    .update(update_data)\
                    .eq("id", zone_id)\
                    .execute()
                
                if response.data:
                    updated_zones.append(ZoneResponse(**response.data[0]))
            
            # Return zones in new order
            return sorted(updated_zones, key=lambda z: z.display_order)
        
        except (ResourceNotFoundError, ValidationError, DatabaseError):
            raise
        except Exception as e:
            raise DatabaseError(f"Failed to reorder zones: {str(e)}")
