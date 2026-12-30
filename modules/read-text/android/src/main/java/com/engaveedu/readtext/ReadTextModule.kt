package com.engaveedu.readtext

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.util.UUID
import kotlin.math.abs

/** Reads the text in a picture and draws the pages of a PDF, on the phone itself. */
class ReadTextModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ReadText")

    AsyncFunction("drawPdf") { uri: String, most: Int ->
      drawPages(appContext.reactContext ?: throw Exceptions.ReactContextLost(), Uri.parse(uri), most)
    }

    AsyncFunction("read") { uri: String, promise: Promise ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      val picture = open(context, Uri.parse(uri))
        ?: throw CodedException("ERR_READ_TEXT", "This file is not a picture.", null)
      val reader = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      fun fail(e: Exception) {
        reader.close()
        promise.reject(CodedException("ERR_READ_TEXT", e.message, e))
      }
      reader.process(InputImage.fromBitmap(picture, 0))
        .addOnFailureListener { fail(it) }
        .addOnSuccessListener { found ->
          val lines = found.textBlocks.flatMap { it.lines }
          val again = lines.map { line ->
            val rest = if (AMOUNT.matches(line.text)) withoutFirstMark(picture, line.boundingBox ?: Rect()) else null
            if (rest == null) Tasks.forResult<Text>(null) else reader.process(InputImage.fromBitmap(rest, 0))
          }
          Tasks.whenAllComplete(again).addOnCompleteListener {
            reader.close()
            promise.resolve(
              lines.mapIndexed { i, line ->
                val box = line.boundingBox ?: Rect()
                mapOf(
                  "text" to line.text,
                  "left" to box.left,
                  "top" to box.top,
                  "height" to box.height(),
                  "rest" to again[i].takeIf { it.isSuccessful }?.result?.text
                )
              }
            )
          }
        }
    }
  }

  /** Draws each page as a picture file in the app's temporary folder. A quote is then shown and backed up like any photo. */
  private fun drawPages(context: Context, uri: Uri, most: Int): List<String> {
    val file = context.contentResolver.openFileDescriptor(uri, "r")
      ?: throw CodedException("ERR_READ_TEXT", "This PDF could not be opened.", null)
    return file.use {
      PdfRenderer(it).use { pdf ->
        (0 until minOf(pdf.pageCount, most)).map { i ->
          pdf.openPage(i).use { page ->
            val height = (PAGE_WIDTH.toLong() * page.height / page.width).coerceIn(1, PAGE_WIDTH * 3L).toInt()
            val picture = Bitmap.createBitmap(PAGE_WIDTH, height, Bitmap.Config.ARGB_8888)
            picture.eraseColor(Color.WHITE)
            page.render(picture, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
            val out = File(context.cacheDir, "page-${UUID.randomUUID()}.jpg")
            out.outputStream().use { o -> picture.compress(Bitmap.CompressFormat.JPEG, 85, o) }
            picture.recycle()
            Uri.fromFile(out).toString()
          }
        }
      }
    }
  }

  /** A big photo is opened smaller, so a phone with little memory can read it too. */
  private fun open(context: Context, uri: Uri): Bitmap? {
    val size = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, size) }
    val scale = BitmapFactory.Options()
    while (size.outWidth / scale.inSampleSize.coerceAtLeast(1) > MAX_WIDTH) {
      scale.inSampleSize = scale.inSampleSize.coerceAtLeast(1) * 2
    }
    return context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, scale) }
  }

  /**
   * The line without the first thing drawn in it, which is the rupee sign. ML Kit does not know that sign: it leaves
   * it out or reads it as a digit, so 7,840 can become 77,840. Reading the line again without it shows which.
   * Null when there is nothing after the first mark.
   */
  private fun withoutFirstMark(picture: Bitmap, box: Rect): Bitmap? {
    val h = box.height()
    val left = (box.left - h * 2 / 3).coerceAtLeast(0)
    val right = (box.right + h / 6).coerceAtMost(picture.width)
    val top = (box.top - h / 6).coerceAtLeast(0)
    val bottom = (box.bottom + h / 6).coerceAtMost(picture.height)
    if (h < 8 || right <= left || bottom <= top) return null
    val ground = picture.getPixel(left, top)
    val isDrawn = BooleanArray(right - left) { i ->
      (top until bottom).any { y -> abs(brightness(picture.getPixel(left + i, y)) - brightness(ground)) > 60 }
    }
    val start = isDrawn.indexOf(true)
    if (start < 0) return null
    val end = (start until isDrawn.size).firstOrNull { !isDrawn[it] } ?: return null
    val next = (end until isDrawn.size).firstOrNull { isDrawn[it] } ?: return null
    val from = Rect(left + (end + next) / 2, top, right, bottom)
    // Small text is read better when it is bigger, with empty space around it.
    val scale = if (h < 60) 2 else 1
    val out = Bitmap.createBitmap((from.width() + h * 2) * scale, (from.height() + h * 2) * scale, Bitmap.Config.ARGB_8888)
    val to = Rect(h * scale, h * scale, (h + from.width()) * scale, (h + from.height()) * scale)
    Canvas(out).apply {
      drawColor(ground)
      drawBitmap(picture, from, to, Paint(Paint.FILTER_BITMAP_FLAG))
    }
    return out
  }

  private fun brightness(p: Int) = (Color.red(p) * 3 + Color.green(p) * 6 + Color.blue(p)) / 10

  private companion object {
    const val MAX_WIDTH = 2600
    const val PAGE_WIDTH = 1440

    /** A number that is short enough to be an amount, with at most three other marks before it. */
    val AMOUNT = Regex("""[^\d]{0,3}\d[\d,. ]{0,12}""")
  }
}
