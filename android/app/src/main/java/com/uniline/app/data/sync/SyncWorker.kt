package com.uniline.app.data.sync

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.uniline.app.UniLineApplication

class SyncWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {
    override suspend fun doWork(): Result {
        val app = applicationContext as? UniLineApplication ?: return Result.success()
        val repo = app.repository
        if (!repo.tokenManager.hasSession()) return Result.success()
        return try {
            repo.getSchedule()
            repo.getGrades()
            repo.getAssignments()
            repo.getAnnouncements()
            Result.success()
        } catch (_: Exception) {
            Result.retry()
        }
    }
}
