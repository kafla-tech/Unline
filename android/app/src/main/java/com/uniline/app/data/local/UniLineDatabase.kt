package com.uniline.app.data.local

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase

@Entity(tableName = "cached_schedule")
data class ScheduleEntity(
    @PrimaryKey val id: String,
    val subjectName: String,
    val subjectCode: String,
    val colorHex: String,
    val groupName: String,
    val teacherName: String,
    val building: String,
    val roomNumber: String,
    val dayOfWeek: Int,
    val startTime: String,
    val endTime: String,
    val durationMinutes: Int,
    val lessonType: String,
    val description: String?,
    val status: String
)

@Entity(tableName = "cached_grades")
data class GradeEntity(
    @PrimaryKey val id: String,
    val studentName: String,
    val subjectName: String,
    val subjectColor: String,
    val score: Double,
    val maxScore: Double,
    val percentage: Double,
    val letterGrade: String,
    val comment: String?,
    val gradedAt: String
)

@Entity(tableName = "cached_assignments")
data class AssignmentEntity(
    @PrimaryKey val id: String,
    val subjectName: String,
    val subjectColor: String,
    val groupName: String,
    val title: String,
    val description: String,
    val dueAt: String,
    val maxScore: Double,
    val status: String
)

@Entity(tableName = "cached_announcements")
data class AnnouncementEntity(
    @PrimaryKey val id: String,
    val title: String,
    val content: String,
    val authorName: String,
    val targetType: String,
    val createdAt: String
)

@Dao
interface UniLineDao {
    @Query("SELECT * FROM cached_schedule ORDER BY dayOfWeek, startTime")
    suspend fun getAllSchedule(): List<ScheduleEntity>

    @Query("DELETE FROM cached_schedule")
    suspend fun clearSchedule()

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertSchedule(items: List<ScheduleEntity>)

    @Query("SELECT * FROM cached_grades ORDER BY gradedAt DESC")
    suspend fun getAllGrades(): List<GradeEntity>

    @Query("DELETE FROM cached_grades")
    suspend fun clearGrades()

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertGrades(items: List<GradeEntity>)

    @Query("SELECT * FROM cached_assignments ORDER BY dueAt ASC")
    suspend fun getAllAssignments(): List<AssignmentEntity>

    @Query("DELETE FROM cached_assignments")
    suspend fun clearAssignments()

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertAssignments(items: List<AssignmentEntity>)

    @Query("SELECT * FROM cached_announcements ORDER BY createdAt DESC")
    suspend fun getAllAnnouncements(): List<AnnouncementEntity>

    @Query("DELETE FROM cached_announcements")
    suspend fun clearAnnouncements()

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertAnnouncements(items: List<AnnouncementEntity>)
}

@Database(
    entities = [
        ScheduleEntity::class,
        GradeEntity::class,
        AssignmentEntity::class,
        AnnouncementEntity::class
    ],
    version = 1,
    exportSchema = false
)
abstract class UniLineDatabase : RoomDatabase() {
    abstract fun dao(): UniLineDao

    companion object {
        fun build(context: Context): UniLineDatabase =
            Room.databaseBuilder(context, UniLineDatabase::class.java, "uniline_offline.db")
                .fallbackToDestructiveMigration()
                .build()
    }
}
